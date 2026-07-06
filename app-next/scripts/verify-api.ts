import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { PrismaClient } from "@prisma/client";
import { DEFAULT_USER_ID } from "../src/lib/current-user";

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

function workbenchJsonRequest(path: string, body: unknown): Request {
  return new Request(`http://local.test${path}`, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function importJsonRequest(path: string, body: unknown): Request {
  return new Request(`http://local.test${path}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function generateJsonRequest(body: unknown): Request {
  return new Request("http://local.test/api/workbench/analysis/generate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function interviewGenerateJsonRequest(body: unknown): Request {
  return new Request("http://local.test/api/workbench/interview/generate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function reviewGenerateJsonRequest(body: unknown): Request {
  return new Request("http://local.test/api/workbench/review/generate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function reindexJsonRequest(): Request {
  return new Request("http://local.test/api/evidence/reindex", { method: "POST" });
}

// Header-less GET request: resolveUserId falls back to DEFAULT_USER_ID, so these
// exercise the "frontend sends no header → default user" regression path.
function getRequest(): Request {
  return new Request("http://local.test/api");
}

// Build a request that declares a specific user via the x-user-id header. Used
// by the cross-user isolation assertions to prove data is partitioned per user.
// NOTE: x-user-id is forgeable — this is an isolation conduit, not auth.
function asUser(userId: string, init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  headers.set("x-user-id", userId);
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return new Request("http://local.test/api", { ...init, headers });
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
    const workbench = await import("../src/app/api/workbench/route");
    const analysisWrite = (await import("../src/app/api/workbench/analysis/route")) as {
      PUT?: (request: Request) => Promise<Response>;
    };
    const interviewWrite = (await import("../src/app/api/workbench/interview/route")) as {
      PUT?: (request: Request) => Promise<Response>;
    };
    const reviewWrite = (await import("../src/app/api/workbench/review/route")) as {
      PUT?: (request: Request) => Promise<Response>;
    };
    const resumeImport = (await import("../src/app/api/import/resume/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const jdImport = (await import("../src/app/api/import/jd/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const interviewImport = (await import("../src/app/api/import/interview/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const analysisGenerate = (await import("../src/app/api/workbench/analysis/generate/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const interviewGenerate = (await import("../src/app/api/workbench/interview/generate/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const reviewGenerate = (await import("../src/app/api/workbench/review/generate/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };
    const evidenceReindex = (await import("../src/app/api/evidence/reindex/route")) as {
      POST?: (request: Request) => Promise<Response>;
    };

    const initial = await collection.GET(getRequest());
    assertEqual(initial.status, 200, "GET /api/jobs should return 200");
    assertEqual(
      ((await readJson(initial)).jobs as unknown[]).length,
      0,
      "initial jobs list should be empty",
    );
    log("GET /api/jobs returns an empty list on a fresh database");

    const emptyResumeResponse = await resume.GET(getRequest());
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

    const emptyWorkbenchResponse = await workbench.GET(getRequest());
    assertEqual(emptyWorkbenchResponse.status, 200, "GET /api/workbench should return 200");
    const emptyWorkbench = await readJson(emptyWorkbenchResponse);
    const emptyAnalysis = emptyWorkbench.analysis as JsonObject;
    const emptyInterview = emptyWorkbench.interview as JsonObject;
    const emptyReview = emptyWorkbench.review as JsonObject;
    assertEqual(
      (emptyAnalysis.keywords as unknown[]).length,
      0,
      "fresh analysis keywords list should be empty",
    );
    assertEqual(
      (emptyAnalysis.recommendations as unknown[]).length,
      0,
      "fresh analysis recommendations list should be empty",
    );
    assertEqual(
      (emptyAnalysis.citations as unknown[]).length,
      0,
      "fresh analysis citations list should be empty",
    );
    assertEqual(
      (emptyInterview.upcomingInterviews as unknown[]).length,
      0,
      "fresh upcomingInterviews list should be empty",
    );
    assertEqual(
      (emptyInterview.questions as unknown[]).length,
      0,
      "fresh interview questions list should be empty",
    );
    assertEqual(
      (emptyInterview.focusItems as unknown[]).length,
      0,
      "fresh interview focusItems list should be empty",
    );
    assertEqual(
      (emptyReview.records as unknown[]).length,
      0,
      "fresh review records list should be empty",
    );
    assertEqual(
      (emptyReview.questions as unknown[]).length,
      0,
      "fresh review questions list should be empty",
    );
    assertEqual(
      (emptyReview.improvementPlan as unknown[]).length,
      0,
      "fresh improvementPlan list should be empty",
    );
    log("GET /api/workbench returns empty arrays on a fresh database");

    const { seedResumeData } = await import("../prisma/seed-data");
    await seedResumeData(prisma);

    const seededResumeResponse = await resume.GET(getRequest());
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

    const { seedWorkbenchData } = await import("../prisma/seed-data");
    await seedWorkbenchData(prisma);

    const seededWorkbenchResponse = await workbench.GET(getRequest());
    assertEqual(seededWorkbenchResponse.status, 200, "seeded GET /api/workbench should return 200");
    const seededWorkbench = await readJson(seededWorkbenchResponse);
    const seededAnalysis = seededWorkbench.analysis as JsonObject;
    const seededInterview = seededWorkbench.interview as JsonObject;
    const seededReview = seededWorkbench.review as JsonObject;
    const seededKeywords = seededAnalysis.keywords as JsonObject[];
    const seededRecommendations = seededAnalysis.recommendations as string[];
    const seededCitations = seededAnalysis.citations as JsonObject[];
    const seededUpcoming = seededInterview.upcomingInterviews as JsonObject[];
    const seededQuestions = seededInterview.questions as JsonObject[];
    const seededFocusItems = seededInterview.focusItems as string[];
    const seededRecords = seededReview.records as JsonObject[];
    const seededReviewQuestions = seededReview.questions as JsonObject[];
    const seededImprovements = seededReview.improvementPlan as JsonObject[];

    assertEqual(seededKeywords.length, 4, "seeded analysis keyword count should match mock data");
    assertEqual(seededKeywords[0]?.score, 94, "first seeded analysis keyword should preserve order");
    assertEqual(
      seededRecommendations.length,
      3,
      "seeded analysis recommendation count should match mock data",
    );
    assertEqual(seededCitations.length, 3, "seeded analysis citation count should match mock data");
    assertEqual(seededUpcoming.length, 2, "seeded upcoming interview count should match mock data");
    assertEqual(seededQuestions.length, 4, "seeded interview question count should match mock data");
    assertEqual(
      seededQuestions[0]?.topic,
      "RAG",
      "first seeded interview question should preserve order",
    );
    assertEqual(seededFocusItems.length, 5, "seeded interview focus count should match mock data");
    assertEqual(seededRecords.length, 3, "seeded review record count should match mock data");
    assertEqual(seededRecords[0]?.score, "B+", "first seeded review record should preserve order");
    assertEqual(
      seededReviewQuestions.length,
      3,
      "seeded review question count should match mock data",
    );
    assertEqual(seededImprovements.length, 3, "seeded improvement item count should match mock data");
    log("GET /api/workbench returns seeded Workbench data");

    const updatedAnalysisPayload = {
      keywords: [
        { label: "Next.js", weight: "core", score: 97 },
        { label: "Prisma", weight: "high", score: 89 },
      ],
      recommendations: [
        "Document the Workbench editing flow from read persistence to editable persistence.",
        "Explain the API verification script and transactional save helpers.",
      ],
      citations: [
        {
          source: "Project experience - AI job-search assistant",
          quote: "Added editable Workbench persistence for Analysis, Interview, and Review.",
          reason: "Directly supports the product baseline.",
        },
      ],
    };

    assert(
      typeof analysisWrite.PUT === "function",
      "PUT /api/workbench/analysis should be implemented",
    );
    const putAnalysisResponse = await analysisWrite.PUT(
      workbenchJsonRequest("/api/workbench/analysis", updatedAnalysisPayload),
    );
    assertEqual(putAnalysisResponse.status, 200, "PUT /api/workbench/analysis should return 200");
    const putAnalysis = await readJson(putAnalysisResponse);
    const putAnalysisKeywords = putAnalysis.keywords as JsonObject[];
    const putAnalysisRecommendations = putAnalysis.recommendations as string[];
    const putAnalysisCitations = putAnalysis.citations as JsonObject[];
    assertEqual(putAnalysisKeywords.length, 2, "PUT analysis should replace keywords");
    assertEqual(putAnalysisKeywords[0]?.label, "Next.js", "PUT analysis should preserve keyword order");
    assertEqual(putAnalysisRecommendations.length, 2, "PUT analysis should replace recommendations");
    assertEqual(
      putAnalysisCitations[0]?.source,
      "Project experience - AI job-search assistant",
      "PUT analysis should save citations",
    );

    const roundTripAnalysis = await readJson(await workbench.GET(getRequest()));
    const savedAnalysis = roundTripAnalysis.analysis as JsonObject;
    assertEqual(
      (savedAnalysis.keywords as JsonObject[])[1]?.score,
      89,
      "GET /api/workbench should read saved analysis keyword score",
    );
    log("PUT /api/workbench/analysis replaces Analysis data");

    const invalidAnalysis = await analysisWrite.PUT(
      workbenchJsonRequest("/api/workbench/analysis", {
        keywords: "not-an-array",
        recommendations: [],
        citations: [],
      }),
    );
    assertEqual(invalidAnalysis.status, 400, "invalid PUT /api/workbench/analysis should return 400");
    assert(
      String((await readJson(invalidAnalysis)).error).includes("keywords 必须是数组"),
      "invalid analysis payload should mention keywords",
    );
    log("PUT /api/workbench/analysis rejects invalid payloads");

    const updatedInterviewPayload = {
      upcomingInterviews: [
        {
          role: "AI product engineering intern",
          company: "Cloud Intelligence",
          time: "Tomorrow 10:00",
          round: "Technical round 1",
          focus: "RAG evidence chains, Next.js APIs, and SQLite persistence.",
        },
      ],
      questions: [
        {
          topic: "RAG",
          question: "How do you prove an AI suggestion comes from traceable evidence?",
          level: "Medium-high",
        },
        {
          topic: "Next.js",
          question: "Why does the Workbench editor use module-level PUT routes?",
          level: "Medium",
        },
      ],
      focusItems: ["Review transactional saves", "Prepare the API verification walkthrough"],
    };

    assert(
      typeof interviewWrite.PUT === "function",
      "PUT /api/workbench/interview should be implemented",
    );
    const putInterviewResponse = await interviewWrite.PUT(
      workbenchJsonRequest("/api/workbench/interview", updatedInterviewPayload),
    );
    assertEqual(putInterviewResponse.status, 200, "PUT /api/workbench/interview should return 200");
    const putInterview = await readJson(putInterviewResponse);
    const putUpcoming = putInterview.upcomingInterviews as JsonObject[];
    const putInterviewQuestions = putInterview.questions as JsonObject[];
    const putFocusItems = putInterview.focusItems as string[];
    assertEqual(putUpcoming.length, 1, "PUT interview should replace upcoming interviews");
    assertEqual(putInterviewQuestions[0]?.topic, "RAG", "PUT interview should preserve question order");
    assertEqual(
      putFocusItems[1],
      "Prepare the API verification walkthrough",
      "PUT interview should save focus items",
    );

    const roundTripInterview = await readJson(await workbench.GET(getRequest()));
    const savedInterview = roundTripInterview.interview as JsonObject;
    assertEqual(
      (savedInterview.questions as JsonObject[])[1]?.level,
      "Medium",
      "GET /api/workbench should read saved interview question level",
    );
    log("PUT /api/workbench/interview replaces Interview data");

    const invalidInterview = await interviewWrite.PUT(
      workbenchJsonRequest("/api/workbench/interview", {
        upcomingInterviews: [],
        questions: [{ topic: "", question: "Missing topic", level: "Medium" }],
        focusItems: [],
      }),
    );
    assertEqual(invalidInterview.status, 400, "invalid PUT /api/workbench/interview should return 400");
    assert(
      String((await readJson(invalidInterview)).error).includes("questions[0].topic 不能为空"),
      "invalid interview payload should mention topic",
    );
    log("PUT /api/workbench/interview rejects invalid payloads");

    const updatedReviewPayload = {
      records: [
        {
          company: "Cloud Intelligence",
          role: "AI product engineering intern",
          round: "Technical round 1",
          result: "Waiting",
          score: "A-",
          issue: "Explain transactional saves and evidence chains more concisely.",
        },
      ],
      questions: [
        {
          topic: "System design",
          question: "How do module-level Workbench saves avoid overwriting unrelated page data?",
        },
      ],
      improvementPlan: [
        {
          title: "Compress project explanation",
          detail: "Describe the problem, solution, verification, and result in 90 seconds.",
          status: "In progress",
        },
        {
          title: "Prepare fallback answers",
          detail: "Cover LLM failure, JSON validation failure, and no-evidence RAG cases.",
          status: "Todo",
        },
      ],
    };

    assert(
      typeof reviewWrite.PUT === "function",
      "PUT /api/workbench/review should be implemented",
    );
    const putReviewResponse = await reviewWrite.PUT(
      workbenchJsonRequest("/api/workbench/review", updatedReviewPayload),
    );
    assertEqual(putReviewResponse.status, 200, "PUT /api/workbench/review should return 200");
    const putReview = await readJson(putReviewResponse);
    const putRecords = putReview.records as JsonObject[];
    const putReviewQuestions = putReview.questions as JsonObject[];
    const putImprovements = putReview.improvementPlan as JsonObject[];
    assertEqual(putRecords[0]?.score, "A-", "PUT review should save records");
    assertEqual(putReviewQuestions.length, 1, "PUT review should replace questions");
    assertEqual(putImprovements[1]?.status, "Todo", "PUT review should preserve improvement order");

    const roundTripReview = await readJson(await workbench.GET(getRequest()));
    const savedReview = roundTripReview.review as JsonObject;
    assertEqual(
      (savedReview.improvementPlan as JsonObject[])[0]?.title,
      "Compress project explanation",
      "GET /api/workbench should read saved improvement plan",
    );
    log("PUT /api/workbench/review replaces Review data");

    const invalidReview = await reviewWrite.PUT(
      workbenchJsonRequest("/api/workbench/review", {
        records: [],
        questions: [],
        improvementPlan: [{ title: "Missing field", detail: "Missing status" }],
      }),
    );
    assertEqual(invalidReview.status, 400, "invalid PUT /api/workbench/review should return 400");
    assert(
      String((await readJson(invalidReview)).error).includes("improvementPlan[0].status 必须是字符串"),
      "invalid review payload should mention status",
    );
    log("PUT /api/workbench/review rejects invalid payloads");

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

    const roundTripResumeResponse = await resume.GET(getRequest());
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

    const listAfterCreate = await collection.GET(getRequest());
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

    const listAfterDelete = await collection.GET(getRequest());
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

    // ---- Import parsing (rule-based preview + append merge) ----

    const parseData = await import("../src/lib/parse-data");

    const resumeParsePreview = parseData.ruleBasedProvider.parseResume(
      [
        "技能：TypeScript, React, Prisma",
        "项目经历",
        "AI 求职助手",
        "- 用 Next.js 和 Prisma 打通简历持久化",
        "- 增加 Workbench 可编辑保存",
      ].join("\n"),
    );
    assert(
      resumeParsePreview.skillTags.includes("TypeScript"),
      "resume parse should extract inline skill tags",
    );
    assertEqual(
      resumeParsePreview.projectExperiences.length,
      1,
      "resume parse should extract one project block",
    );
    assertEqual(
      resumeParsePreview.projectExperiences[0]?.title,
      "AI 求职助手",
      "resume parse should use the first block line as the title",
    );
    log("parseResume extracts skills and project experiences");

    const jdParsePreview = parseData.ruleBasedProvider.parseJd(
      ["职位：AI 产品实习生", "公司：云端智能", "城市：上海", "负责 RAG 证据链设计。"].join("\n"),
    );
    assertEqual(jdParsePreview.title, "AI 产品实习生", "jd parse should read labeled title");
    assertEqual(jdParsePreview.company, "云端智能", "jd parse should read labeled company");
    assertEqual(jdParsePreview.city, "上海", "jd parse should read labeled city");
    assert(jdParsePreview.jd.includes("RAG 证据链"), "jd parse should preserve full text");
    log("parseJd reads labeled fields and preserves full text");

    const interviewParsePreview = parseData.ruleBasedProvider.parseInterview(
      ["公司：云端智能", "岗位：AI 产品实习生", "Q: 你如何保证证据可追溯？", "谈谈你的项目难点？"].join("\n"),
    );
    assertEqual(
      interviewParsePreview.records.length,
      1,
      "interview parse should build a record from company/role",
    );
    assertEqual(
      interviewParsePreview.questions.length,
      2,
      "interview parse should capture explicit and trailing-question lines",
    );
    log("parseInterview extracts records and questions");

    const mergedResume = parseData.mergeResumePreview(
      {
        resumeVersions: [
          { name: "主版本", target: "全栈", score: "90%", updated: "2026-07-06", status: "主推" },
        ],
        projectExperiences: [{ title: "旧项目", detail: "旧描述", tags: ["Next.js"] }],
        skillTags: ["TypeScript", "React"],
      },
      {
        projectExperiences: [{ title: "新项目", detail: "新描述", tags: [] }],
        skillTags: ["React", "Prisma"],
      },
    );
    assertEqual(mergedResume.resumeVersions.length, 1, "merge should keep existing resume versions");
    assertEqual(
      mergedResume.projectExperiences.length,
      2,
      "merge should append new project experiences",
    );
    assertEqual(
      mergedResume.projectExperiences[0]?.title,
      "旧项目",
      "merge should keep existing projects before appended ones",
    );
    assertEqual(mergedResume.skillTags.length, 3, "merge should de-duplicate skill tags");
    log("mergeResumePreview appends without overwriting and de-dupes skills");

    const mergedReview = parseData.mergeReviewPreview(
      {
        records: [
          { company: "旧公司", role: "旧岗位", round: "一面", result: "通过", score: "A", issue: "无" },
        ],
        questions: [{ topic: "旧主题", question: "旧问题？" }],
        improvementPlan: [{ title: "旧计划", detail: "旧细节", status: "进行中" }],
      },
      {
        records: [
          { company: "新公司", role: "新岗位", round: "二面", result: "待反馈", score: "待评估", issue: "待复盘" },
        ],
        questions: [{ topic: "面试提问", question: "新问题？" }],
      },
    );
    assertEqual(mergedReview.records.length, 2, "merge should append review records");
    assertEqual(mergedReview.questions.length, 2, "merge should append review questions");
    assertEqual(
      mergedReview.improvementPlan.length,
      1,
      "merge should keep the existing improvement plan untouched",
    );
    log("mergeReviewPreview appends records and questions without overwriting");

    // ---- Import parsing routes (preview only, no DB writes) ----

    assert(
      typeof resumeImport.POST === "function",
      "POST /api/import/resume should be implemented",
    );
    const resumeImportResponse = await resumeImport.POST(
      importJsonRequest("/api/import/resume", {
        text: ["技能：Go, Rust", "项目经历", "分布式系统", "- 设计一致性协议"].join("\n"),
      }),
    );
    assertEqual(resumeImportResponse.status, 200, "POST /api/import/resume should return 200");
    const resumeImportBody = await readJson(resumeImportResponse);
    const resumeImportPreview = resumeImportBody.preview as JsonObject;
    assert(
      (resumeImportPreview.skillTags as string[]).includes("Go"),
      "resume import preview should include parsed skills",
    );
    assertEqual(
      (resumeImportPreview.projectExperiences as JsonObject[]).length,
      1,
      "resume import preview should include parsed projects",
    );
    log("POST /api/import/resume returns a resume preview");

    const emptyResumeImport = await resumeImport.POST(
      importJsonRequest("/api/import/resume", { text: "   " }),
    );
    assertEqual(emptyResumeImport.status, 400, "empty resume import should return 400");
    log("POST /api/import/resume rejects empty input");

    assert(typeof jdImport.POST === "function", "POST /api/import/jd should be implemented");
    const jdImportResponse = await jdImport.POST(
      importJsonRequest("/api/import/jd", {
        text: ["职位：后端实习生", "公司：数据平台", "负责服务端接口。"].join("\n"),
      }),
    );
    assertEqual(jdImportResponse.status, 200, "POST /api/import/jd should return 200");
    const jdImportPreview = (await readJson(jdImportResponse)).preview as JsonObject;
    assertEqual(jdImportPreview.title, "后端实习生", "jd import preview should include parsed title");
    assertEqual(jdImportPreview.company, "数据平台", "jd import preview should include parsed company");
    log("POST /api/import/jd returns a job preview");

    const emptyJdImport = await jdImport.POST(importJsonRequest("/api/import/jd", { text: "" }));
    assertEqual(emptyJdImport.status, 400, "empty jd import should return 400");
    log("POST /api/import/jd rejects empty input");

    assert(
      typeof interviewImport.POST === "function",
      "POST /api/import/interview should be implemented",
    );
    const interviewImportResponse = await interviewImport.POST(
      importJsonRequest("/api/import/interview", {
        text: ["公司：数据平台", "岗位：后端实习生", "Q: 讲讲你的项目？"].join("\n"),
      }),
    );
    assertEqual(interviewImportResponse.status, 200, "POST /api/import/interview should return 200");
    const interviewImportPreview = (await readJson(interviewImportResponse)).preview as JsonObject;
    assertEqual(
      (interviewImportPreview.records as JsonObject[]).length,
      1,
      "interview import preview should include a record",
    );
    assertEqual(
      (interviewImportPreview.questions as JsonObject[]).length,
      1,
      "interview import preview should include a question",
    );
    log("POST /api/import/interview returns a review preview");

    const emptyInterviewImport = await interviewImport.POST(
      importJsonRequest("/api/import/interview", { text: "" }),
    );
    assertEqual(emptyInterviewImport.status, 400, "empty interview import should return 400");
    log("POST /api/import/interview rejects empty input");

    // ---- AI analysis generation (stub path only, no network/key) ----

    const analysisGen = await import("../src/lib/analysis-generate");
    const { validateAnalysisInput } = await import("../src/lib/workbench-data");

    // The stub provider is deterministic and needs no network/key. It follows
    // the real { job, resumeSkills, resumeProjects } input shape.
    const stubInput = {
      job: {
        title: "AI 产品实习生",
        company: "云端智能",
        city: "上海",
        jd: "负责 RAG 证据链设计，需要 TypeScript、Next.js、Prisma 经验。",
      },
      resumeSkills: ["TypeScript", "Next.js", "Go"],
      resumeProjects: [
        { title: "AI 求职助手", detail: "用 Next.js 和 Prisma 打通持久化。", tags: ["Next.js", "Prisma"] },
      ],
    };
    const stubResult = await analysisGen.stubAnalysisProvider.generate(stubInput as never);
    assert(stubResult.keywords.length > 0, "stub generation should produce keywords");
    assert(
      stubResult.keywords.every(
        (k) => Number.isInteger(k.score) && k.score >= 0 && k.score <= 100,
      ),
      "stub keyword scores must be integers within 0-100",
    );
    assert(stubResult.citations.length > 0, "stub generation should cite resume evidence");
    assert(
      validateAnalysisInput(stubResult).ok,
      "stub generation output should pass validateAnalysisInput",
    );
    log("stubAnalysisProvider produces deterministic, valid analysis");

    // Seed a job so the generate route has a real target.
    const genJobResponse = await collection.POST(
      jsonRequest("POST", {
        title: "AI 产品实习生",
        company: "云端智能",
        city: "上海",
        salary: "300/天",
        status: "APPLIED",
        matchScore: 90,
        jd: "负责 RAG 证据链设计，需要 TypeScript、Next.js、Prisma 经验。",
        summary: "用于验证 AI 分析生成。",
        strengths: ["TypeScript"],
        risks: [],
        evidence: [],
        prep: [],
      }),
    );
    assertEqual(genJobResponse.status, 201, "seed job for generate should return 201");
    const createdAnalysisJobId = ((await readJson(genJobResponse)).job as JsonObject).id as string;

    assert(
      typeof analysisGenerate.POST === "function",
      "POST /api/workbench/analysis/generate should be implemented",
    );

    const missingJob = await analysisGenerate.POST!(generateJsonRequest({}));
    assertEqual(missingJob.status, 400, "generate without jobId should return 400");

    const unknownJob = await analysisGenerate.POST!(generateJsonRequest({ jobId: "does-not-exist" }));
    assertEqual(unknownJob.status, 400, "generate with unknown jobId should return 400");

    // Snapshot persisted analysis before generation to prove no-persist.
    const beforeGen = (await readJson(await workbench.GET(getRequest()))).analysis as JsonObject;
    const beforeKeywordCount = (beforeGen.keywords as JsonObject[]).length;

    const generateResponse = await analysisGenerate.POST!(
      generateJsonRequest({ jobId: createdAnalysisJobId }),
    );
    assertEqual(generateResponse.status, 200, "generate with valid jobId should return 200");
    const generateBody = await readJson(generateResponse);
    assertEqual(generateBody.source, "stub", "no-key environment should use the stub provider");
    const generatedPreview = generateBody.preview as JsonObject;
    assert(
      (generatedPreview.keywords as JsonObject[]).length > 0,
      "generate preview should include keywords",
    );
    assert(
      validateAnalysisInput(generatedPreview).ok,
      "generate preview should pass validateAnalysisInput",
    );
    log("POST /api/workbench/analysis/generate returns a valid stub preview");

    // Generation must not persist: the saved analysis is unchanged afterward.
    const afterGen = (await readJson(await workbench.GET(getRequest()))).analysis as JsonObject;
    assertEqual(
      (afterGen.keywords as JsonObject[]).length,
      beforeKeywordCount,
      "generate must not change persisted analysis keyword count",
    );
    log("POST /api/workbench/analysis/generate does not persist to the database");

    // ---- AI interview-prep generation (stub path only, no network/key) ----

    const interviewGen = await import("../src/lib/interview-generate");
    const reviewGen = await import("../src/lib/review-generate");
    const { validateInterviewInput, validateReviewInput } = await import(
      "../src/lib/workbench-data"
    );

    const genStubInput = {
      job: {
        title: "AI 产品实习生",
        company: "云端智能",
        city: "上海",
        jd: "负责 RAG 证据链设计，需要 TypeScript、Next.js、Prisma 经验。",
      },
      resumeSkills: ["TypeScript", "Next.js", "Go"],
      resumeProjects: [
        { title: "AI 求职助手", detail: "用 Next.js 和 Prisma 打通持久化。", tags: ["Next.js", "Prisma"] },
      ],
    };

    const interviewStub = await interviewGen.stubInterviewProvider.generate(
      genStubInput as never,
    );
    assertEqual(
      (interviewStub.upcomingInterviews as unknown[]).length,
      0,
      "interview stub must leave upcomingInterviews empty (user schedule)",
    );
    assert(
      interviewStub.questions.length > 0,
      "interview stub should produce at least one question",
    );
    assert(
      validateInterviewInput(interviewStub).ok,
      "interview stub output should pass validateInterviewInput",
    );
    log("stubInterviewProvider produces deterministic, valid interview prep");

    const reviewStub = await reviewGen.stubReviewProvider.generate(genStubInput as never);
    assertEqual(
      (reviewStub.records as unknown[]).length,
      0,
      "review stub must leave records empty (real outcomes)",
    );
    assert(
      reviewStub.improvementPlan.length > 0,
      "review stub should produce at least one improvement item",
    );
    assert(
      validateReviewInput(reviewStub).ok,
      "review stub output should pass validateReviewInput",
    );
    log("stubReviewProvider produces deterministic, valid review plan");

    assert(
      typeof interviewGenerate.POST === "function",
      "POST /api/workbench/interview/generate should be implemented",
    );

    const missingInterviewJob = await interviewGenerate.POST!(
      interviewGenerateJsonRequest({}),
    );
    assertEqual(missingInterviewJob.status, 400, "interview generate without jobId should return 400");

    const unknownInterviewJob = await interviewGenerate.POST!(
      interviewGenerateJsonRequest({ jobId: "does-not-exist" }),
    );
    assertEqual(
      unknownInterviewJob.status,
      400,
      "interview generate with unknown jobId should return 400",
    );

    // Snapshot persisted interview before generation to prove no-persist.
    const beforeInterviewGen = (await readJson(await workbench.GET(getRequest()))).interview as JsonObject;
    const beforeInterviewQuestionCount = (beforeInterviewGen.questions as JsonObject[]).length;

    const interviewGenerateResponse = await interviewGenerate.POST!(
      interviewGenerateJsonRequest({ jobId: createdAnalysisJobId }),
    );
    assertEqual(
      interviewGenerateResponse.status,
      200,
      "interview generate with valid jobId should return 200",
    );
    const interviewGenerateBody = await readJson(interviewGenerateResponse);
    assertEqual(
      interviewGenerateBody.source,
      "stub",
      "no-key environment should use the interview stub provider",
    );
    const interviewPreview = interviewGenerateBody.preview as JsonObject;
    assert(
      (interviewPreview.questions as JsonObject[]).length > 0,
      "interview generate preview should include questions",
    );
    assert(
      validateInterviewInput(interviewPreview).ok,
      "interview generate preview should pass validateInterviewInput",
    );
    log("POST /api/workbench/interview/generate returns a valid stub preview");

    const afterInterviewGen = (await readJson(await workbench.GET(getRequest()))).interview as JsonObject;
    assertEqual(
      (afterInterviewGen.questions as JsonObject[]).length,
      beforeInterviewQuestionCount,
      "interview generate must not change persisted interview question count",
    );
    log("POST /api/workbench/interview/generate does not persist to the database");

    // ---- AI review generation (stub path only, no network/key) ----

    assert(
      typeof reviewGenerate.POST === "function",
      "POST /api/workbench/review/generate should be implemented",
    );

    const missingReviewJob = await reviewGenerate.POST!(reviewGenerateJsonRequest({}));
    assertEqual(missingReviewJob.status, 400, "review generate without jobId should return 400");

    const unknownReviewJob = await reviewGenerate.POST!(
      reviewGenerateJsonRequest({ jobId: "does-not-exist" }),
    );
    assertEqual(
      unknownReviewJob.status,
      400,
      "review generate with unknown jobId should return 400",
    );

    // Snapshot persisted review before generation to prove no-persist.
    const beforeReviewGen = (await readJson(await workbench.GET(getRequest()))).review as JsonObject;
    const beforeImprovementCount = (beforeReviewGen.improvementPlan as JsonObject[]).length;

    const reviewGenerateResponse = await reviewGenerate.POST!(
      reviewGenerateJsonRequest({ jobId: createdAnalysisJobId }),
    );
    assertEqual(
      reviewGenerateResponse.status,
      200,
      "review generate with valid jobId should return 200",
    );
    const reviewGenerateBody = await readJson(reviewGenerateResponse);
    assertEqual(
      reviewGenerateBody.source,
      "stub",
      "no-key environment should use the review stub provider",
    );
    const reviewPreview = reviewGenerateBody.preview as JsonObject;
    assert(
      (reviewPreview.improvementPlan as JsonObject[]).length > 0,
      "review generate preview should include an improvement plan",
    );
    assert(
      validateReviewInput(reviewPreview).ok,
      "review generate preview should pass validateReviewInput",
    );
    log("POST /api/workbench/review/generate returns a valid stub preview");

    const afterReviewGen = (await readJson(await workbench.GET(getRequest()))).review as JsonObject;
    assertEqual(
      (afterReviewGen.improvementPlan as JsonObject[]).length,
      beforeImprovementCount,
      "review generate must not change persisted improvement plan count",
    );
    log("POST /api/workbench/review/generate does not persist to the database");

    // ---- RAG evidence retrieval (EvidenceChunk + traceable sourceId) ----

    const evidenceIndex = await import("../src/lib/evidence-index");

    // Rebuild the global evidence index from the current DB rows.
    assert(
      typeof evidenceReindex.POST === "function",
      "POST /api/evidence/reindex should be implemented",
    );
    const reindexResponse = await evidenceReindex.POST!(
      new Request("http://local.test/api/evidence/reindex", { method: "POST" }),
    );
    assertEqual(reindexResponse.status, 200, "POST /api/evidence/reindex should return 200");

    const chunkRows = await prisma.evidenceChunk.findMany();
    assert(chunkRows.length > 0, "reindex should produce evidence chunks");
    assert(
      chunkRows.every(
        (row) =>
          typeof row.sourceId === "string" &&
          row.sourceId.length > 0 &&
          typeof row.sourceType === "string" &&
          row.sourceType.length > 0,
      ),
      "every evidence chunk should carry a non-empty sourceId and sourceType",
    );
    log("POST /api/evidence/reindex builds evidence chunks with traceable anchors");

    // retrieveEvidence finds the resume project chunk and anchors to the real row.
    const projectRow = await prisma.projectExperience.findFirst({
      orderBy: [{ sortOrder: "asc" }],
    });
    assert(projectRow !== null, "a persisted resume project should exist for retrieval");
    const hits = await evidenceIndex.retrieveEvidence(DEFAULT_USER_ID, projectRow!.title, {
      limit: 5,
    });
    assert(hits.length > 0, "retrieveEvidence should return hits for a known project title");
    assertEqual(
      hits[0]?.chunk.sourceType,
      "resume_project",
      "top retrieval hit for a project title should be a resume_project chunk",
    );
    assertEqual(
      hits[0]?.chunk.sourceId,
      projectRow!.id,
      "top retrieval hit sourceId should point at the real project row",
    );
    log("retrieveEvidence returns the matching chunk anchored to its source row");

    // Analysis generation now binds citations to real evidence chunks.
    const boundGenResponse = await analysisGenerate.POST!(
      generateJsonRequest({ jobId: createdAnalysisJobId }),
    );
    assertEqual(boundGenResponse.status, 200, "analysis generate should return 200 after reindex");
    const boundPreview = (await readJson(boundGenResponse)).preview as JsonObject;
    const boundCitations = boundPreview.citations as JsonObject[];
    assert(boundCitations.length > 0, "analysis generate should still produce citations");

    const tracedCitations = boundCitations.filter(
      (citation) => typeof citation.sourceId === "string" && (citation.sourceId as string).length > 0,
    );
    assert(
      tracedCitations.length > 0,
      "at least one generated citation should be bound to a real evidence chunk",
    );
    const allChunkIds = new Set(
      (await prisma.evidenceChunk.findMany({ select: { id: true } })).map((row) => row.id),
    );
    assert(
      tracedCitations.every((citation) => allChunkIds.has(citation.sourceId as string)),
      "no citation should reference a sourceId absent from EvidenceChunk (no orphans)",
    );
    assert(
      boundCitations.every(
        (citation) =>
          (typeof citation.sourceId === "string" && (citation.sourceId as string).length > 0) ||
          String(citation.source).includes("待验证"),
      ),
      "each citation must be either evidence-bound or marked 待验证",
    );
    log("analysis generation binds citations to traceable evidence sourceIds");

    // sourceId / sourceType survive the PUT /api/workbench/analysis round-trip.
    const tracedCitation = tracedCitations[0]!;
    const passthroughPayload = {
      keywords: [{ label: "Prisma", weight: "core", score: 88 }],
      recommendations: ["Keep AI suggestions traceable to resume evidence."],
      citations: [
        {
          source: tracedCitation.source,
          quote: tracedCitation.quote,
          reason: tracedCitation.reason,
          sourceId: tracedCitation.sourceId,
          sourceType: tracedCitation.sourceType,
        },
      ],
    };
    const putBound = await analysisWrite.PUT!(
      workbenchJsonRequest("/api/workbench/analysis", passthroughPayload),
    );
    assertEqual(putBound.status, 200, "PUT analysis with sourceId should return 200");
    const savedBound = (await readJson(await workbench.GET(getRequest()))).analysis as JsonObject;
    const savedCitation = (savedBound.citations as JsonObject[])[0];
    assertEqual(
      savedCitation?.sourceId,
      tracedCitation.sourceId,
      "saved citation should preserve the evidence sourceId",
    );
    assertEqual(
      savedCitation?.sourceType,
      tracedCitation.sourceType,
      "saved citation should preserve the evidence sourceType",
    );
    log("PUT /api/workbench/analysis persists citation sourceId and sourceType");

    // ---- Cross-user data isolation ----
    //
    // Everything above ran header-less, i.e. under DEFAULT_USER_ID. These
    // assertions declare distinct users via the (forgeable) x-user-id header and
    // prove the data layer partitions reads/writes by userId. This is an
    // isolation conduit, NOT authentication — the header can be spoofed.

    const USER_A = "iso_user_a";
    const USER_B = "iso_user_b";

    // User A writes a full resume; User B reads empty (no cross-user leak).
    const isolationResumePayload = {
      resumeVersions: [
        { name: "用户A简历", target: "隔离测试", score: "88%", updated: "2026-07-07", status: "主推" },
      ],
      projectExperiences: [
        { title: "隔离项目Alpha", detail: "仅属于用户A的项目经历，用于隔离验证。", tags: ["Isolation"] },
      ],
      skillTags: ["IsolationSkill"],
    };
    const putResumeA = await resume.PUT!(
      asUser(USER_A, { method: "PUT", body: JSON.stringify(isolationResumePayload) }),
    );
    assertEqual(putResumeA.status, 200, "User A PUT /api/resume should return 200");

    const resumeB = await readJson(await resume.GET(asUser(USER_B)));
    assertEqual(
      (resumeB.resumeVersions as unknown[]).length,
      0,
      "User B should not see User A's resume versions",
    );
    assertEqual(
      (resumeB.projectExperiences as unknown[]).length,
      0,
      "User B should not see User A's project experiences",
    );
    assertEqual(
      (resumeB.skillTags as unknown[]).length,
      0,
      "User B should not see User A's skill tags",
    );
    // User A still reads its own resume back.
    const resumeARead = await readJson(await resume.GET(asUser(USER_A)));
    assertEqual(
      (resumeARead.resumeVersions as JsonObject[])[0]?.name,
      "用户A简历",
      "User A should read back its own resume",
    );
    log("resume data is isolated per user (A writes, B reads empty)");

    // User A creates a job; User B cannot list, read, patch, or delete it.
    const isolationJobPayload = {
      title: "用户A岗位",
      company: "隔离公司",
      city: "上海",
      salary: "",
      status: "APPLIED",
      matchScore: 70,
      jd: "仅属于用户A的岗位描述。",
      summary: "",
      strengths: [],
      risks: [],
      evidence: [],
      prep: [],
    };
    const createJobA = await collection.POST(
      asUser(USER_A, { method: "POST", body: JSON.stringify(isolationJobPayload) }),
    );
    assertEqual(createJobA.status, 201, "User A POST /api/jobs should return 201");
    const jobAId = ((await readJson(createJobA)).job as JsonObject).id as string;

    const jobsB = (await readJson(await collection.GET(asUser(USER_B)))).jobs as JsonObject[];
    assertEqual(jobsB.length, 0, "User B jobs list should not include User A's job");

    const jobBGet = await item.GET(asUser(USER_B), {
      params: Promise.resolve({ id: jobAId }),
    });
    assertEqual(jobBGet.status, 404, "User B GET of User A's job should return 404");

    const jobBPatch = await item.PATCH(
      asUser(USER_B, { method: "PATCH", body: JSON.stringify({ status: "INTERVIEW" }) }),
      { params: Promise.resolve({ id: jobAId }) },
    );
    assertEqual(jobBPatch.status, 404, "User B PATCH of User A's job should return 404");

    const jobBDelete = await item.DELETE(asUser(USER_B), {
      params: Promise.resolve({ id: jobAId }),
    });
    assertEqual(jobBDelete.status, 404, "User B DELETE of User A's job should return 404");

    // User A's job survived B's attempts and is unchanged.
    const jobAGet = await item.GET(asUser(USER_A), {
      params: Promise.resolve({ id: jobAId }),
    });
    assertEqual(jobAGet.status, 200, "User A GET of its own job should return 200");
    assertEqual(
      ((await readJson(jobAGet)).job as JsonObject).status,
      "APPLIED",
      "User A's job status should be untouched by User B's PATCH attempt",
    );
    log("single-job routes are isolated per user (B gets 404, A's row untouched)");

    // User A writes analysis; User B reads empty analysis.
    const isolationAnalysisPayload = {
      keywords: [{ label: "IsolationKeyword", weight: "core", score: 91 }],
      recommendations: ["用户A的分析建议。"],
      citations: [],
    };
    const putAnalysisA = await analysisWrite.PUT!(
      asUser(USER_A, { method: "PUT", body: JSON.stringify(isolationAnalysisPayload) }),
    );
    assertEqual(putAnalysisA.status, 200, "User A PUT /api/workbench/analysis should return 200");

    const workbenchB = await readJson(await workbench.GET(asUser(USER_B)));
    assertEqual(
      ((workbenchB.analysis as JsonObject).keywords as unknown[]).length,
      0,
      "User B should not see User A's analysis keywords",
    );
    log("workbench analysis is isolated per user (A writes, B reads empty)");

    // RAG retrieval is user-scoped: reindex under A, then a matching query as B
    // finds nothing while the same query as A hits A's project chunk.
    const reindexA = await evidenceReindex.POST!(asUser(USER_A, { method: "POST" }));
    assertEqual(reindexA.status, 200, "User A reindex should return 200");

    const isoQuery = "隔离项目Alpha";
    const hitsB = await evidenceIndex.retrieveEvidence(USER_B, isoQuery, { limit: 5 });
    assertEqual(hitsB.length, 0, "User B retrieval should not hit User A's evidence chunks");
    const hitsA = await evidenceIndex.retrieveEvidence(USER_A, isoQuery, { limit: 5 });
    assert(hitsA.length > 0, "User A retrieval should hit its own evidence chunks");
    assertEqual(
      hitsA[0]?.chunk.sourceType,
      "resume_project",
      "User A's top hit should be its resume project chunk",
    );
    log("RAG evidence retrieval is isolated per user (A indexes, B retrieves nothing)");

    // Default fallback: a header-less request resolves to DEFAULT_USER_ID and
    // still reads the default user's data (the earlier PUT /api/resume result),
    // so the header-less frontend keeps working unchanged.
    const defaultResume = await readJson(await resume.GET(getRequest()));
    assertEqual(
      (defaultResume.resumeVersions as JsonObject[]).length,
      2,
      "header-less GET should resolve to DEFAULT_USER_ID and read its data",
    );
    assertEqual(
      (defaultResume.resumeVersions as JsonObject[])[0]?.name,
      "后端工程方向",
      "header-less GET should read the default user's resume, not User A's",
    );
    log("header-less requests fall back to DEFAULT_USER_ID (frontend unchanged)");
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


