import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";

type JsonObject = Record<string, unknown>;
type PrismaHandle = PrismaClient;

const scriptDir = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(scriptDir, "..");

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (!Object.is(actual, expected)) {
    throw new Error(`${message}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

async function readJson(response: Response): Promise<JsonObject> {
  return (await response.json()) as JsonObject;
}

function jsonRequest(method: string, body: unknown): Request {
  return new Request("http://local.test/api/jobs", {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function resumeJsonRequest(method: string, body: unknown): Request {
  return new Request("http://local.test/api/resume", {
    method,
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function log(message: string): void {
  console.log(`[ok] ${message}`);
}

async function collectStderr<T>(
  run: () => Promise<T>,
): Promise<{ messages: string[]; result: T }> {
  const originalWrite = process.stderr.write.bind(process.stderr);
  const messages: string[] = [];
  process.stderr.write = ((chunk: unknown, ...args: unknown[]) => {
    messages.push(String(chunk));
    return originalWrite(chunk as string | Uint8Array, ...(args as []));
  }) as typeof process.stderr.write;
  try {
    const result = await run();
    return { messages, result };
  } finally {
    process.stderr.write = originalWrite as typeof process.stderr.write;
  }
}

async function setupDatabase(): Promise<string> {
  const tempName = `verify-api-${Date.now()}`;
  const tempDir = join(appRoot, "tmp", tempName);
  await mkdir(tempDir, { recursive: true });

  // Prisma resolves SQLite file URLs relative to prisma/schema.prisma, so this
  // points at app-next/tmp/<tempName>/verify.db for both CLI and runtime use.
  process.env.DATABASE_URL = `file:../tmp/${tempName}/verify.db`;

  return tempDir;
}

function stripLineComments(sql: string): string {
  return sql
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n");
}

function splitStatements(sql: string): string[] {
  return stripLineComments(sql)
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function applyMigrations(prisma: PrismaHandle): Promise<void> {
  const migrationsDir = join(appRoot, "prisma", "migrations");
  const entries = await readdir(migrationsDir, { withFileTypes: true });
  const migrationDirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const migrationDir of migrationDirs) {
    const sql = await readFile(join(migrationsDir, migrationDir, "migration.sql"), "utf8");
    for (const statement of splitStatements(sql)) {
      await prisma.$executeRawUnsafe(statement);
    }
  }
}

async function cleanup(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
}

async function main(): Promise<void> {
  let tempDir = "";
  let prisma: PrismaHandle | null = null;

  try {
    tempDir = await setupDatabase();
    prisma = (await import("../src/lib/prisma")).prisma as PrismaHandle;
    await applyMigrations(prisma);
    log("temporary SQLite database migrated");

    const collection = await import("../src/app/api/jobs/route");
    const item = await import("../src/app/api/jobs/[id]/route");
    const resume = (await import("../src/app/api/resume/route")) as typeof import(
      "../src/app/api/resume/route"
    ) & {
      PUT?: (request: Request) => Promise<Response>;
    };

    const initial = await collection.GET();
    assertEqual(initial.status, 200, "GET /api/jobs should return 200");
    assertEqual(
      ((await readJson(initial)).jobs as unknown[]).length,
      0,
      "initial jobs list should be empty",
    );
    log("GET /api/jobs returns an empty list on a fresh database");

    const emptyResumeResponse = await resume.GET();
    assertEqual(emptyResumeResponse.status, 200, "GET /api/resume should return 200");
    const emptyResume = await readJson(emptyResumeResponse);
    assertEqual(
      (emptyResume.resumeVersions as unknown[]).length,
      0,
      "fresh resumeVersions list should be empty",
    );
    assertEqual(
      (emptyResume.projectExperiences as unknown[]).length,
      0,
      "fresh projectExperiences list should be empty",
    );
    assertEqual(
      (emptyResume.skillTags as unknown[]).length,
      0,
      "fresh skillTags list should be empty",
    );
    log("GET /api/resume returns empty arrays on a fresh database");

    const { seedResumeData } = await import("../prisma/seed-data");
    await seedResumeData(prisma);

    const seededResumeResponse = await resume.GET();
    assertEqual(seededResumeResponse.status, 200, "seeded GET /api/resume should return 200");
    const seededResume = await readJson(seededResumeResponse);
    const seededVersions = seededResume.resumeVersions as JsonObject[];
    const seededProjects = seededResume.projectExperiences as JsonObject[];
    const seededSkillTags = seededResume.skillTags as string[];

    assertEqual(seededVersions.length, 3, "seeded resumeVersions count should match mock data");
    assertEqual(
      seededVersions[0]?.name,
      "AI 应用方向",
      "first seeded resume version should preserve order",
    );
    assertEqual(seededProjects.length, 3, "seeded projectExperiences count should match mock data");
    assert(
      Array.isArray(seededProjects[0]?.tags),
      "project experience tags should deserialize to an array",
    );
    assertEqual(
      (seededProjects[0]?.tags as string[])[0],
      "RAG",
      "project experience tags should preserve order",
    );
    assertEqual(seededSkillTags.length, 11, "seeded skillTags count should match mock data");
    assertEqual(seededSkillTags[0], "React", "first skill tag should preserve order");
    log("GET /api/resume returns seeded resume data");

    const updatedResumePayload = {
      resumeVersions: [
        {
          name: "后端工程方向",
          target: "Node.js / Prisma 实习",
          score: "96%",
          updated: "2026-07-06",
          status: "主推",
        },
        {
          name: "全栈产品方向",
          target: "Next.js 产品工程",
          score: "92%",
          updated: "2026-07-06",
          status: "备用",
        },
      ],
      projectExperiences: [
        {
          title: "简历编辑器",
          detail: "用事务保存简历版本、项目经历和技能标签，保持排序稳定。",
          tags: ["Next.js", "Prisma", "SQLite"],
        },
      ],
      skillTags: ["TypeScript", "Next.js", "Prisma"],
    };
    assert(typeof resume.PUT === "function", "PUT /api/resume should be implemented");
    const putResumeResponse = await resume.PUT(
      resumeJsonRequest("PUT", updatedResumePayload),
    );
    assertEqual(putResumeResponse.status, 200, "PUT /api/resume should return 200");
    const putResume = await readJson(putResumeResponse);
    const putVersions = putResume.resumeVersions as JsonObject[];
    const putProjects = putResume.projectExperiences as JsonObject[];
    const putSkillTags = putResume.skillTags as string[];
    assertEqual(putVersions.length, 2, "PUT should replace seeded resume versions");
    assertEqual(putVersions[0]?.name, "后端工程方向", "PUT should preserve version order");
    assertEqual(putVersions[1]?.name, "全栈产品方向", "PUT should preserve second version");
    assertEqual(putProjects.length, 1, "PUT should replace seeded project experiences");
    assertEqual(
      (putProjects[0]?.tags as string[])[2],
      "SQLite",
      "PUT should preserve project tag order",
    );
    assertEqual(putSkillTags.length, 3, "PUT should replace seeded skill tags");
    assertEqual(putSkillTags[0], "TypeScript", "PUT should preserve skill tag order");
    log("PUT /api/resume replaces all resume tables");

    const roundTripResumeResponse = await resume.GET();
    assertEqual(roundTripResumeResponse.status, 200, "GET after PUT /api/resume should return 200");
    const roundTripResume = await readJson(roundTripResumeResponse);
    const roundTripVersions = roundTripResume.resumeVersions as JsonObject[];
    const roundTripProjects = roundTripResume.projectExperiences as JsonObject[];
    const roundTripSkillTags = roundTripResume.skillTags as string[];
    assertEqual(roundTripVersions.length, 2, "GET after PUT should return replacement versions");
    assertEqual(
      roundTripVersions[0]?.target,
      "Node.js / Prisma 实习",
      "GET after PUT should read saved version fields",
    );
    assertEqual(roundTripProjects.length, 1, "GET after PUT should return replacement projects");
    assertEqual(
      (roundTripProjects[0]?.tags as string[])[0],
      "Next.js",
      "GET after PUT should read saved project tags",
    );
    assertEqual(roundTripSkillTags[2], "Prisma", "GET after PUT should read saved skill tags");
    log("GET /api/resume reads back data written by PUT");

    const invalidResume = await resume.PUT(
      resumeJsonRequest("PUT", {
        resumeVersions: "not-an-array",
        projectExperiences: [],
        skillTags: [],
      }),
    );
    assertEqual(invalidResume.status, 400, "invalid PUT /api/resume should return 400");
    assert(
      String((await readJson(invalidResume)).error).includes("resumeVersions 必须是数组"),
      "invalid PUT should mention resumeVersions",
    );
    log("PUT /api/resume rejects invalid payloads");

    const createResponse = await collection.POST(
      jsonRequest("POST", {
        title: "测试开发实习生",
        company: "规范科技",
        city: "上海",
        salary: "200-250/天",
        status: "APPLIED",
        matchScore: 88,
        jd: "负责 Next.js 应用和 API 验收。",
        summary: "适合验证 Phase 3B 数据链路。",
        strengths: ["Next.js", "Prisma"],
        risks: ["需要补充自动化测试"],
        evidence: [
          {
            type: "project",
            title: "AI 求职助手",
            quote: "打通 Job CRUD",
            relevance: "直接相关",
          },
        ],
        prep: [
          {
            title: "复习 Prisma",
            detail: "确认 migration 和 CRUD 行为",
            priority: "high",
          },
        ],
      }),
    );
    assertEqual(createResponse.status, 201, "POST /api/jobs should return 201");
    const created = (await readJson(createResponse)).job as JsonObject;
    assert(
      typeof created.id === "string" && created.id.length > 0,
      "created job should include id",
    );
    assertEqual(created.title, "测试开发实习生", "created title should round-trip");
    assertEqual(created.matchScore, 88, "created matchScore should round-trip");
    log("POST /api/jobs creates a persisted job");

    const listAfterCreate = await collection.GET();
    const listedJobs = (await readJson(listAfterCreate)).jobs as JsonObject[];
    assertEqual(listedJobs.length, 1, "created job should appear in list");
    assertEqual(listedJobs[0]?.id, created.id, "listed job id should match created job");
    log("GET /api/jobs lists the created job");

    const patchResponse = await item.PATCH(
      jsonRequest("PATCH", {
        status: "INTERVIEW",
        matchScore: 91,
        summary: "更新后进入面试阶段。",
      }),
      { params: Promise.resolve({ id: created.id as string }) },
    );
    assertEqual(patchResponse.status, 200, "PATCH /api/jobs/[id] should return 200");
    const patched = (await readJson(patchResponse)).job as JsonObject;
    assertEqual(patched.status, "INTERVIEW", "patched status should persist");
    assertEqual(patched.matchScore, 91, "patched matchScore should persist");
    log("PATCH /api/jobs/[id] updates scalar fields");

    const getOneResponse = await item.GET(new Request("http://local.test/api/jobs"), {
      params: Promise.resolve({ id: created.id as string }),
    });
    assertEqual(getOneResponse.status, 200, "GET /api/jobs/[id] should return 200");
    assertEqual(
      ((await readJson(getOneResponse)).job as JsonObject).summary,
      "更新后进入面试阶段。",
      "GET one should return patched summary",
    );
    log("GET /api/jobs/[id] returns the patched job");

    const deleteResponse = await item.DELETE(new Request("http://local.test/api/jobs"), {
      params: Promise.resolve({ id: created.id as string }),
    });
    assertEqual(deleteResponse.status, 200, "DELETE /api/jobs/[id] should return 200");
    assertEqual((await readJson(deleteResponse)).ok, true, "DELETE should return ok true");
    log("DELETE /api/jobs/[id] removes the job");

    const listAfterDelete = await collection.GET();
    assertEqual(
      ((await readJson(listAfterDelete)).jobs as unknown[]).length,
      0,
      "deleted job should no longer appear in list",
    );
    log("GET /api/jobs stays consistent after delete");

    const invalidJson = await collection.POST(
      new Request("http://local.test/api/jobs", {
        method: "POST",
        body: "{not json",
        headers: { "Content-Type": "application/json" },
      }),
    );
    assertEqual(invalidJson.status, 400, "invalid JSON should return 400");
    assertEqual(
      (await readJson(invalidJson)).error,
      "请求体不是合法 JSON",
      "invalid JSON error should be stable",
    );
    log("POST /api/jobs rejects invalid JSON");

    const invalidCreate = await collection.POST(
      jsonRequest("POST", {
        title: "",
        company: "",
        city: "",
        matchScore: 200,
      }),
    );
    assertEqual(invalidCreate.status, 400, "invalid create payload should return 400");
    assert(
      String((await readJson(invalidCreate)).error).includes("岗位名称不能为空"),
      "invalid create should mention title",
    );
    log("POST /api/jobs rejects invalid payloads");

    const emptyPatch = await item.PATCH(jsonRequest("PATCH", {}), {
      params: Promise.resolve({ id: "missing-id" }),
    });
    assertEqual(emptyPatch.status, 400, "empty PATCH should return 400");
    assertEqual(
      (await readJson(emptyPatch)).error,
      "没有可更新的字段",
      "empty PATCH error should be stable",
    );
    log("PATCH /api/jobs/[id] rejects empty updates");

    const missingGet = await item.GET(new Request("http://local.test/api/jobs"), {
      params: Promise.resolve({ id: "missing-id" }),
    });
    assertEqual(missingGet.status, 404, "missing GET should return 404");
    assertEqual(
      (await readJson(missingGet)).error,
      "岗位不存在",
      "missing GET error should be stable",
    );
    log("GET /api/jobs/[id] returns 404 for missing jobs");

    const { messages: missingDeleteErrors, result: missingDelete } = await collectStderr(
      () =>
        item.DELETE(new Request("http://local.test/api/jobs"), {
          params: Promise.resolve({ id: "missing-id" }),
        }),
    );
    assertEqual(
      missingDeleteErrors.length,
      0,
      "missing DELETE should not write Prisma errors to stderr",
    );
    assertEqual(missingDelete.status, 404, "missing DELETE should return 404");
    assertEqual(
      (await readJson(missingDelete)).error,
      "岗位不存在",
      "missing DELETE error should be stable",
    );
    log("DELETE /api/jobs/[id] returns 404 for missing jobs");
  } finally {
    await prisma?.$disconnect();
    if (tempDir) {
      await cleanup(tempDir);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


