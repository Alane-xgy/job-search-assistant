import type { PrismaClient } from "@prisma/client";
import { rebuildEvidenceIndex } from "../src/lib/evidence-index";
import { DEFAULT_USER_ID } from "../src/lib/current-user";
import {
  analysisCitations,
  analysisKeywords,
  analysisRecommendations,
  improvementPlan,
  interviewFocus,
  interviewQuestions,
  jobs,
  projectExperiences,
  resumeVersions,
  reviewQuestions,
  reviewRecords,
  skillTags,
  upcomingInterviews,
} from "../src/data/mock";

export type SeedPrisma = Pick<
  PrismaClient,
  | "user"
  | "job"
  | "resumeVersion"
  | "projectExperience"
  | "skillTag"
  | "analysisKeyword"
  | "analysisRecommendation"
  | "analysisCitation"
  | "upcomingInterview"
  | "interviewQuestion"
  | "interviewFocusItem"
  | "reviewRecord"
  | "reviewQuestion"
  | "improvementItem"
  | "evidenceChunk"
  | "$transaction"
>;

// Ensure the default isolation owner exists before any userId-bearing row is
// created (SQLite enforces the FK). Idempotent so the seed functions can each
// call it independently — the verify script seeds resume/workbench in isolation.
export async function ensureDefaultUser(prisma: SeedPrisma): Promise<void> {
  await prisma.user.upsert({
    where: { id: DEFAULT_USER_ID },
    update: {},
    create: { id: DEFAULT_USER_ID },
  });
}

export async function seedJobs(prisma: SeedPrisma): Promise<void> {
  await ensureDefaultUser(prisma);
  await prisma.job.deleteMany();

  for (const [index, job] of jobs.entries()) {
    await prisma.job.create({
      data: {
        userId: DEFAULT_USER_ID,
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
  await ensureDefaultUser(prisma);
  await prisma.skillTag.deleteMany();
  await prisma.projectExperience.deleteMany();
  await prisma.resumeVersion.deleteMany();

  for (const [index, version] of resumeVersions.entries()) {
    await prisma.resumeVersion.create({
      data: {
        userId: DEFAULT_USER_ID,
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
        userId: DEFAULT_USER_ID,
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
        userId: DEFAULT_USER_ID,
        label,
        sortOrder: index,
      },
    });
  }
}

export async function seedWorkbenchData(prisma: SeedPrisma): Promise<void> {
  await ensureDefaultUser(prisma);
  await prisma.improvementItem.deleteMany();
  await prisma.reviewQuestion.deleteMany();
  await prisma.reviewRecord.deleteMany();
  await prisma.interviewFocusItem.deleteMany();
  await prisma.interviewQuestion.deleteMany();
  await prisma.upcomingInterview.deleteMany();
  await prisma.analysisCitation.deleteMany();
  await prisma.analysisRecommendation.deleteMany();
  await prisma.analysisKeyword.deleteMany();

  for (const [index, item] of analysisKeywords.entries()) {
    await prisma.analysisKeyword.create({
      data: {
        userId: DEFAULT_USER_ID,
        label: item.label,
        weight: item.weight,
        score: item.score,
        sortOrder: index,
      },
    });
  }

  for (const [index, text] of analysisRecommendations.entries()) {
    await prisma.analysisRecommendation.create({
      data: {
        userId: DEFAULT_USER_ID,
        text,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of analysisCitations.entries()) {
    await prisma.analysisCitation.create({
      data: {
        userId: DEFAULT_USER_ID,
        source: item.source,
        quote: item.quote,
        reason: item.reason,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of upcomingInterviews.entries()) {
    await prisma.upcomingInterview.create({
      data: {
        userId: DEFAULT_USER_ID,
        role: item.role,
        company: item.company,
        time: item.time,
        round: item.round,
        focus: item.focus,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of interviewQuestions.entries()) {
    await prisma.interviewQuestion.create({
      data: {
        userId: DEFAULT_USER_ID,
        topic: item.topic,
        question: item.question,
        level: item.level,
        sortOrder: index,
      },
    });
  }

  for (const [index, text] of interviewFocus.entries()) {
    await prisma.interviewFocusItem.create({
      data: {
        userId: DEFAULT_USER_ID,
        text,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of reviewRecords.entries()) {
    await prisma.reviewRecord.create({
      data: {
        userId: DEFAULT_USER_ID,
        company: item.company,
        role: item.role,
        round: item.round,
        result: item.result,
        score: item.score,
        issue: item.issue,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of reviewQuestions.entries()) {
    await prisma.reviewQuestion.create({
      data: {
        userId: DEFAULT_USER_ID,
        topic: item.topic,
        question: item.question,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of improvementPlan.entries()) {
    await prisma.improvementItem.create({
      data: {
        userId: DEFAULT_USER_ID,
        title: item.title,
        detail: item.detail,
        status: item.status,
        sortOrder: index,
      },
    });
  }
}

// Rebuild the evidence index after resume/review data is seeded so RAG
// retrieval has traceable chunks to bind AI citations against. JD fragments
// stay lazy (built per job at generation time), so this only covers globals.
export async function seedEvidenceIndex(prisma: SeedPrisma): Promise<void> {
  await rebuildEvidenceIndex(DEFAULT_USER_ID, prisma);
}

export async function seedAll(prisma: SeedPrisma): Promise<void> {
  await seedJobs(prisma);
  await seedResumeData(prisma);
  await seedWorkbenchData(prisma);
  await seedEvidenceIndex(prisma);
}
