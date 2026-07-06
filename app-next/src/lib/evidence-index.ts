import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { tokenize } from "@/lib/generation";

// The subset of PrismaClient the index needs. Accepting a handle (defaulting to
// the app singleton) lets the seed script rebuild through its own client.
export type EvidenceIndexPrisma = Pick<
  PrismaClient,
  | "projectExperience"
  | "skillTag"
  | "reviewRecord"
  | "reviewQuestion"
  | "job"
  | "evidenceChunk"
  | "$transaction"
>;

// RAG evidence index (keyword-based, no vector store).
//
// rebuildEvidenceIndex() clears and rebuilds the global fragments from the
// current resume / skill / review rows; indexJobJd() adds per-job JD fragments
// on demand. retrieveEvidence() scores stored fragments against a query by
// keyword overlap so generated citations can bind to a real chunk and carry a
// traceable sourceId back to the originating row.
//
// This module reads raw Prisma rows directly to get their ids — the read-only
// getResumeData()/getReviewData() helpers intentionally omit ids, so we do not
// change their return shape here.

export type EvidenceSourceType = "resume_project" | "skill" | "jd" | "review";

export interface EvidenceChunkData {
  id: string;
  sourceType: EvidenceSourceType;
  sourceId: string;
  sourceRef: string;
  content: string;
  keywords: string[];
  jobId: string | null;
}

export interface EvidenceHit {
  chunk: EvidenceChunkData;
  score: number;
}

interface ChunkSeed {
  userId: string;
  sourceType: EvidenceSourceType;
  sourceId: string;
  sourceRef: string;
  content: string;
  jobId: string | null;
}

// De-duplicate keywords while keeping insertion order.
function uniqueTokens(...texts: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const text of texts) {
    for (const token of tokenize(text)) {
      if (!seen.has(token)) {
        seen.add(token);
        out.push(token);
      }
    }
  }
  return out;
}

function seedToRow(seed: ChunkSeed, sortOrder: number) {
  return {
    userId: seed.userId,
    sourceType: seed.sourceType,
    sourceId: seed.sourceId,
    sourceRef: seed.sourceRef,
    content: seed.content,
    keywords: JSON.stringify(uniqueTokens(seed.sourceRef, seed.content)),
    jobId: seed.jobId,
    sortOrder,
  };
}

// Rebuild the global (non-JD) evidence index from current DB rows. JD fragments
// are job-scoped and rebuilt lazily by indexJobJd(), so they are left intact.
export async function rebuildEvidenceIndex(
  userId: string,
  client: EvidenceIndexPrisma = prisma,
): Promise<number> {
  const [projects, skills, reviewRecords, reviewQuestions] = await Promise.all([
    client.projectExperience.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    client.skillTag.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    client.reviewRecord.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    client.reviewQuestion.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  const seeds: ChunkSeed[] = [];

  for (const project of projects) {
    const tags = parseTags(project.tags);
    seeds.push({
      userId,
      sourceType: "resume_project",
      sourceId: project.id,
      sourceRef: `项目经历 · ${project.title}`,
      content: [project.title, project.detail, tags.join(" ")].filter(Boolean).join(" "),
      jobId: null,
    });
  }

  for (const skill of skills) {
    seeds.push({
      userId,
      sourceType: "skill",
      sourceId: skill.id,
      sourceRef: `技能标签 · ${skill.label}`,
      content: skill.label,
      jobId: null,
    });
  }

  for (const record of reviewRecords) {
    seeds.push({
      userId,
      sourceType: "review",
      sourceId: record.id,
      sourceRef: `复盘记录 · ${record.company} ${record.role}`,
      content: [record.company, record.role, record.round, record.issue]
        .filter(Boolean)
        .join(" "),
      jobId: null,
    });
  }

  for (const question of reviewQuestions) {
    seeds.push({
      userId,
      sourceType: "review",
      sourceId: question.id,
      sourceRef: `复盘问题 · ${question.topic}`,
      content: [question.topic, question.question].filter(Boolean).join(" "),
      jobId: null,
    });
  }

  await client.$transaction(async (tx) => {
    // Only this user's global chunks are cleared/rebuilt; other users' chunks
    // and this user's job-scoped JD chunks stay intact.
    await tx.evidenceChunk.deleteMany({ where: { userId, jobId: null } });
    if (seeds.length > 0) {
      await tx.evidenceChunk.createMany({
        data: seeds.map((seed, index) => seedToRow(seed, index)),
      });
    }
  });

  return seeds.length;
}

// (Re)build JD fragments for one job. JD text is split into paragraph chunks so
// retrieval can match specific requirement lines. Safe to call before every
// generation to keep JD fragments current.
export async function indexJobJd(userId: string, jobId: string): Promise<number> {
  // Scope the lookup by userId so one user cannot index another user's JD.
  const job = await prisma.job.findFirst({ where: { id: jobId, userId } });
  if (!job) return 0;

  const paragraphs = job.jd
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 1);

  const seeds: ChunkSeed[] = paragraphs.map((paragraph, index) => ({
    userId,
    sourceType: "jd" as const,
    sourceId: `${job.id}:jd:${index}`,
    sourceRef: `岗位 JD · ${job.title}`,
    content: paragraph,
    jobId: job.id,
  }));

  await prisma.$transaction(async (tx) => {
    await tx.evidenceChunk.deleteMany({ where: { userId, jobId: job.id } });
    if (seeds.length > 0) {
      await tx.evidenceChunk.createMany({
        data: seeds.map((seed, index) => seedToRow(seed, index)),
      });
    }
  });

  return seeds.length;
}

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

function rowToChunk(row: {
  id: string;
  sourceType: string;
  sourceId: string;
  sourceRef: string;
  content: string;
  keywords: string;
  jobId: string | null;
}): EvidenceChunkData {
  return {
    id: row.id,
    sourceType: row.sourceType as EvidenceSourceType,
    sourceId: row.sourceId,
    sourceRef: row.sourceRef,
    content: row.content,
    keywords: parseTags(row.keywords),
    jobId: row.jobId,
  };
}

export interface RetrieveOptions {
  jobId?: string;
  limit?: number;
}

// Keyword-overlap retrieval. Scores each candidate chunk by the number of query
// tokens it contains, lightly normalized by keyword count so a huge chunk does
// not dominate by sheer size. Returns top-N hits with score > 0.
export async function retrieveEvidence(
  userId: string,
  query: string,
  options: RetrieveOptions = {},
): Promise<EvidenceHit[]> {
  const { jobId, limit = 3 } = options;
  const queryTokens = new Set(tokenize(query));
  if (queryTokens.size === 0) return [];

  // This user's global chunks (jobId null) plus, when a jobId is given, that
  // job's JD chunks. Every candidate is scoped by userId so retrieval never
  // crosses user boundaries.
  const rows = await prisma.evidenceChunk.findMany({
    where: {
      userId,
      ...(jobId ? { OR: [{ jobId: null }, { jobId }] } : { jobId: null }),
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  const hits: Array<EvidenceHit & { rank: number }> = [];
  for (const row of rows) {
    const chunk = rowToChunk(row);
    if (chunk.keywords.length === 0) continue;

    let overlap = 0;
    for (const keyword of chunk.keywords) {
      if (queryTokens.has(keyword)) overlap += 1;
    }
    if (overlap === 0) continue;

    // `score` is the raw overlap count so callers can threshold on a meaningful
    // integer (score >= 1 == at least one shared keyword) regardless of chunk
    // size. `rank` lightly normalizes by keyword count for ordering only, so a
    // long chunk does not outrank a tight match on sheer size.
    const rank = overlap / (1 + Math.log2(chunk.keywords.length + 1));
    hits.push({ chunk, score: overlap, rank });
  }

  hits.sort((a, b) => b.rank - a.rank);
  return hits.slice(0, limit).map(({ chunk, score }) => ({ chunk, score }));
}
