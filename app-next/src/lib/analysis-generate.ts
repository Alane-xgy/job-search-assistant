import type { AnalysisData } from "@/lib/workbench-data";
import { validateAnalysisInput } from "@/lib/workbench-data";
import { getResumeData } from "@/lib/resume-data";
import { prisma } from "@/lib/prisma";
import { rowToJob, type JobRow } from "@/lib/job-serialize";
import type { Job } from "@/types";
import { chatJson, LlmError } from "@/lib/llm-client";
import {
  clampScore,
  resolveProvider,
  tokenize,
  type GenerationSource,
} from "@/lib/generation";
import { indexJobJd, retrieveEvidence } from "@/lib/evidence-index";

// Structured AI analysis generation.
//
// Generation only *produces* an AnalysisData preview; it never writes to the
// database. The client shows the preview inside the existing AnalysisEditor and
// the user saves it through the already-verified PUT /api/workbench/analysis.
//
// A `AnalysisProvider` boundary keeps the real LLM implementation swappable and
// lets tests and key-less local development run against a deterministic stub.

export interface AnalysisGenerationInput {
  job: Job;
  resumeSkills: string[];
  resumeProjects: { title: string; detail: string; tags: string[] }[];
}

export type AnalysisSource = GenerationSource;

export interface AnalysisGenerationResult {
  data: AnalysisData;
  source: AnalysisSource;
}

export interface AnalysisProvider {
  generate(input: AnalysisGenerationInput): Promise<AnalysisData>;
}

// ---- Rule-based stub provider ----
//
// Deterministic so it can be asserted in verification without any network.
// Matches JD tokens against resume skills/tags to produce keyword scores,
// derives recommendations from unmatched JD terms, and cites resume projects.

function stubGenerate(input: AnalysisGenerationInput): AnalysisData {
  const { job, resumeSkills, resumeProjects } = input;
  const jdTokens = new Set(tokenize(job.jd));
  const skillPool = resumeSkills.map((skill) => skill.trim()).filter(Boolean);

  const keywords = skillPool.slice(0, 6).map((skill) => {
    const hit = jdTokens.has(skill.toLowerCase());
    return {
      label: skill,
      weight: hit ? "核心" : "参考",
      score: hit ? clampScore(80 + skill.length) : clampScore(45 + skill.length),
    };
  });

  const matchedCount = keywords.filter((k) => k.weight === "核心").length;
  const recommendations: string[] = [];
  if (skillPool.length === 0) {
    recommendations.push("简历技能标签为空，建议先补充与岗位相关的核心技能。");
  }
  if (matchedCount < keywords.length) {
    recommendations.push(
      `岗位 JD 中仍有未覆盖的关键词，建议在简历中补充与「${job.title}」直接相关的量化成果。`,
    );
  }
  recommendations.push("为每条项目经历补充可验证的产出数据（指标、规模或结果）。");

  const citations = resumeProjects.slice(0, 3).map((project) => ({
    source: `项目经历 · ${project.title}`,
    quote: project.detail,
    reason: `与「${job.title}」的岗位要求相关，可作为匹配证据。`,
  }));

  return { keywords, recommendations, citations };
}

export const stubAnalysisProvider: AnalysisProvider = {
  generate: async (input) => stubGenerate(input),
};

// ---- LLM provider ----
//
// Builds a strict JSON instruction, calls the OpenAI-compatible endpoint, and
// validates the parsed output with the existing validateAnalysisInput so a
// malformed model response is rejected instead of persisted.

function buildPrompt(input: AnalysisGenerationInput): string {
  return [
    "你是一个求职匹配分析助手。基于以下岗位和简历数据，输出一段 JSON。",
    "JSON 必须包含三个字段：",
    "- keywords: 数组，每项 { label: 字符串, weight: 字符串, score: 0-100 的整数 }",
    "- recommendations: 字符串数组",
    "- citations: 数组，每项 { source: 字符串, quote: 字符串, reason: 字符串 }",
    "citations 的 source 和 quote 必须来自提供的简历数据，不能虚构。",
    "",
    `岗位名称：${input.job.title}`,
    `公司：${input.job.company}`,
    `城市：${input.job.city}`,
    `岗位描述：${input.job.jd}`,
    "",
    `简历技能：${input.resumeSkills.join("、") || "（无）"}`,
    "简历项目经历：",
    ...input.resumeProjects.map(
      (p) => `- ${p.title}：${p.detail}（标签：${p.tags.join("、") || "无"}）`,
    ),
  ].join("\n");
}

async function llmGenerate(input: AnalysisGenerationInput): Promise<AnalysisData> {
  const content = await chatJson([
    { role: "system", content: "只返回合法 JSON，不要额外解释。" },
    { role: "user", content: buildPrompt(input) },
  ]);

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new LlmError("LLM 返回的内容不是合法 JSON");
  }

  const result = validateAnalysisInput(parsed);
  if (!result.ok || !result.data) {
    throw new LlmError(`LLM 输出校验失败：${result.errors.join("；")}`);
  }
  return result.data;
}

export const llmAnalysisProvider: AnalysisProvider = {
  generate: llmGenerate,
};

// ---- Provider resolution ----

export function resolveAnalysisProvider(): {
  provider: AnalysisProvider;
  source: GenerationSource;
} {
  return resolveProvider(llmAnalysisProvider, stubAnalysisProvider);
}

// ---- Input assembly ----

export async function buildAnalysisInput(
  userId: string,
  jobId: string,
): Promise<AnalysisGenerationInput | null> {
  const row = await prisma.job.findFirst({ where: { id: jobId, userId } });
  if (!row) return null;

  const job = rowToJob(row as unknown as JobRow);
  const resume = await getResumeData(userId);

  return {
    job,
    resumeSkills: resume.skillTags,
    resumeProjects: resume.projectExperiences.map((p) => ({
      title: p.title,
      detail: p.detail,
      tags: p.tags,
    })),
  };
}

// ---- Evidence binding (RAG) ----
//
// After a provider produces citations, match each one against the retrievable
// evidence index. A hit above threshold rewrites the citation to quote the real
// chunk and carries its EvidenceChunk.id as `sourceId` (with `sourceType`) so
// the UI can trace it back. A miss is marked 待验证 (weak evidence) and never
// pretends to be sourced.

const EVIDENCE_SCORE_THRESHOLD = 1;

async function bindCitations(
  userId: string,
  citations: AnalysisData["citations"],
  jobId: string,
): Promise<AnalysisData["citations"]> {
  const bound: AnalysisData["citations"] = [];

  for (const citation of citations) {
    // Query with the citation's own text so the match reflects its content.
    const query = `${citation.quote} ${citation.source}`;
    const hits = await retrieveEvidence(userId, query, { jobId, limit: 1 });
    const best = hits[0];

    if (best && best.score >= EVIDENCE_SCORE_THRESHOLD) {
      // Anchor the citation to the EvidenceChunk row itself; the chunk in turn
      // carries sourceId/sourceRef back to the originating resume/JD/review row.
      bound.push({
        source: best.chunk.sourceRef,
        quote: best.chunk.content,
        reason: citation.reason,
        sourceId: best.chunk.id,
        sourceType: best.chunk.sourceType,
      });
    } else {
      // No traceable evidence: keep the text but flag it as unverified.
      bound.push({
        source: citation.source.includes("待验证")
          ? citation.source
          : `${citation.source}（待验证）`,
        quote: citation.quote,
        reason: citation.reason,
      });
    }
  }

  return bound;
}

// ---- Top-level generation entry ----

export async function generateAnalysis(
  userId: string,
  jobId: string,
): Promise<AnalysisGenerationResult | null> {
  const input = await buildAnalysisInput(userId, jobId);
  if (!input) return null;

  const { provider, source } = resolveAnalysisProvider();
  const data = await provider.generate(input);

  // Ensure this job's JD fragments exist, then bind citations to real evidence.
  await indexJobJd(userId, jobId);
  const citations = await bindCitations(userId, data.citations, jobId);

  return { data: { ...data, citations }, source };
}
