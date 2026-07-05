import type { PrismaClient } from "@prisma/client";
import {
  jobs,
  projectExperiences,
  resumeVersions,
  skillTags,
} from "../src/data/mock";

export type SeedPrisma = Pick<
  PrismaClient,
  "job" | "resumeVersion" | "projectExperience" | "skillTag"
>;

export async function seedJobs(prisma: SeedPrisma): Promise<void> {
  await prisma.job.deleteMany();

  for (const [index, job] of jobs.entries()) {
    await prisma.job.create({
      data: {
        title: job.title,
        company: job.company,
        city: job.city,
        salary: job.salary,
        status: job.status,
        matchScore: job.matchScore,
        jd: job.jd,
        summary: job.summary,
        strengths: JSON.stringify(job.strengths),
        risks: JSON.stringify(job.risks),
        evidence: JSON.stringify(job.evidence),
        prep: JSON.stringify(job.prep),
        sortOrder: index,
      },
    });
  }
}

export async function seedResumeData(prisma: SeedPrisma): Promise<void> {
  await prisma.skillTag.deleteMany();
  await prisma.projectExperience.deleteMany();
  await prisma.resumeVersion.deleteMany();

  for (const [index, version] of resumeVersions.entries()) {
    await prisma.resumeVersion.create({
      data: {
        name: version.name,
        target: version.target,
        score: version.score,
        updated: version.updated,
        status: version.status,
        sortOrder: index,
      },
    });
  }

  for (const [index, experience] of projectExperiences.entries()) {
    await prisma.projectExperience.create({
      data: {
        title: experience.title,
        detail: experience.detail,
        tags: JSON.stringify(experience.tags),
        sortOrder: index,
      },
    });
  }

  for (const [index, label] of skillTags.entries()) {
    await prisma.skillTag.create({
      data: {
        label,
        sortOrder: index,
      },
    });
  }
}

export async function seedAll(prisma: SeedPrisma): Promise<void> {
  await seedJobs(prisma);
  await seedResumeData(prisma);
}
