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

export async function getResumeData(): Promise<ResumeData> {
  const [resumeRows, projectRows, skillRows] = await Promise.all([
    prisma.resumeVersion.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.projectExperience.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.skillTag.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return {
    resumeVersions: resumeRows.map((row) => rowToResumeVersion(row)),
    projectExperiences: projectRows.map((row) => rowToProjectExperience(row)),
    skillTags: skillRows.map((row) => row.label),
  };
}
