import type { ProjectExperience, ResumeVersion } from "@/types";
import { prisma } from "@/lib/prisma";

export interface ResumeData {
  resumeVersions: ResumeVersion[];
  projectExperiences: ProjectExperience[];
  skillTags: string[];
}

export interface ResumeVersionRow {
  name: string;
  target: string;
  score: string;
  updated: string;
  status: string;
  sortOrder: number;
}

export interface ProjectExperienceRow {
  title: string;
  detail: string;
  tags: string;
  sortOrder: number;
}

export interface SkillTagRow {
  label: string;
  sortOrder: number;
}

export interface ResumeValidationResult {
  ok: boolean;
  errors: string[];
  data?: ResumeData;
}

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

export function rowToResumeVersion(row: ResumeVersionRow): ResumeVersion {
  return {
    name: row.name,
    target: row.target,
    score: row.score,
    updated: row.updated,
    status: row.status,
  };
}

export function rowToProjectExperience(row: ProjectExperienceRow): ProjectExperience {
  return {
    title: row.title,
    detail: row.detail,
    tags: parseStringArray(row.tags),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readRequiredString(
  value: unknown,
  fieldName: string,
  errors: string[],
): string {
  if (typeof value !== "string") {
    errors.push(`${fieldName} 必须是字符串`);
    return "";
  }

  const trimmed = value.trim();
  if (!trimmed) {
    errors.push(`${fieldName} 不能为空`);
  }
  return trimmed;
}

function readStringArray(
  value: unknown,
  fieldName: string,
  errors: string[],
): string[] {
  if (!Array.isArray(value)) {
    errors.push(`${fieldName} 必须是字符串数组`);
    return [];
  }

  return value
    .map((item, index) => {
      if (typeof item !== "string") {
        errors.push(`${fieldName}[${index}] 必须是字符串`);
        return "";
      }
      const trimmed = item.trim();
      if (!trimmed) {
        errors.push(`${fieldName}[${index}] 不能为空`);
      }
      return trimmed;
    })
    .filter(Boolean);
}

export function validateResumeInput(body: unknown): ResumeValidationResult {
  if (!isRecord(body)) {
    return { ok: false, errors: ["请求体必须是 JSON 对象"] };
  }

  const errors: string[] = [];
  const resumeVersions: ResumeVersion[] = [];
  const projectExperiences: ProjectExperience[] = [];
  let skillTags: string[] = [];

  if (!Array.isArray(body.resumeVersions)) {
    errors.push("resumeVersions 必须是数组");
  } else {
    body.resumeVersions.forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push(`resumeVersions[${index}] 必须是对象`);
        return;
      }

      resumeVersions.push({
        name: readRequiredString(item.name, `resumeVersions[${index}].name`, errors),
        target: readRequiredString(item.target, `resumeVersions[${index}].target`, errors),
        score: readRequiredString(item.score, `resumeVersions[${index}].score`, errors),
        updated: readRequiredString(item.updated, `resumeVersions[${index}].updated`, errors),
        status: readRequiredString(item.status, `resumeVersions[${index}].status`, errors),
      });
    });
  }

  if (!Array.isArray(body.projectExperiences)) {
    errors.push("projectExperiences 必须是数组");
  } else {
    body.projectExperiences.forEach((item, index) => {
      if (!isRecord(item)) {
        errors.push(`projectExperiences[${index}] 必须是对象`);
        return;
      }

      projectExperiences.push({
        title: readRequiredString(
          item.title,
          `projectExperiences[${index}].title`,
          errors,
        ),
        detail: readRequiredString(
          item.detail,
          `projectExperiences[${index}].detail`,
          errors,
        ),
        tags: readStringArray(item.tags, `projectExperiences[${index}].tags`, errors),
      });
    });
  }

  skillTags = readStringArray(body.skillTags, "skillTags", errors);

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: [],
    data: {
      resumeVersions,
      projectExperiences,
      skillTags,
    },
  };
}

export async function getResumeData(userId: string): Promise<ResumeData> {
  const [resumeRows, projectRows, skillRows] = await Promise.all([
    prisma.resumeVersion.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.projectExperience.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.skillTag.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return {
    resumeVersions: resumeRows.map((row) => rowToResumeVersion(row)),
    projectExperiences: projectRows.map((row) => rowToProjectExperience(row)),
    skillTags: skillRows.map((row) => row.label),
  };
}

export async function saveResumeData(userId: string, input: ResumeData): Promise<ResumeData> {
  await prisma.$transaction(async (tx) => {
    await tx.skillTag.deleteMany({ where: { userId } });
    await tx.projectExperience.deleteMany({ where: { userId } });
    await tx.resumeVersion.deleteMany({ where: { userId } });

    if (input.resumeVersions.length > 0) {
      await tx.resumeVersion.createMany({
        data: input.resumeVersions.map((version, index) => ({
          userId,
          name: version.name,
          target: version.target,
          score: version.score,
          updated: version.updated,
          status: version.status,
          sortOrder: index,
        })),
      });
    }

    if (input.projectExperiences.length > 0) {
      await tx.projectExperience.createMany({
        data: input.projectExperiences.map((experience, index) => ({
          userId,
          title: experience.title,
          detail: experience.detail,
          tags: JSON.stringify(experience.tags),
          sortOrder: index,
        })),
      });
    }

    if (input.skillTags.length > 0) {
      await tx.skillTag.createMany({
        data: input.skillTags.map((label, index) => ({
          userId,
          label,
          sortOrder: index,
        })),
      });
    }
  });

  return getResumeData(userId);
}
