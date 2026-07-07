import type { ReviewData } from "@/lib/workbench-data";
import { validateReviewInput } from "@/lib/workbench-data";
import { getResumeData } from "@/lib/resume-data";
import { prisma } from "@/lib/prisma";
import { rowToJob, type JobRow } from "@/lib/job-serialize";
import type { Job } from "@/types";
import { chatJson, LlmError } from "@/lib/llm-client";
import {
  resolveProvider,
  tokenize,
  type GenerationSource,
} from "@/lib/generation";

// Structured AI review (retrospective) generation.
//
// Mirrors analysis-generate.ts: generation only *produces* a ReviewData preview
// and never writes to the database. The client loads the preview into the
// existing ReviewEditor and the user saves it through the already-verified
// PUT /api/workbench/review.
//
// Only `questions` (question review) and `improvementPlan` are generated.
// `records` are the user's real interview outcomes and must not be invented by
// the model, so they stay empty and the user fills them in.

export interface ReviewGenerationInput {
  job: Job;
  resumeSkills: string[];
  resumeProjects: { title: string; detail: string; tags: string[] }[];
}

export type ReviewSource = GenerationSource;

export interface ReviewGenerationResult {
  data: ReviewData;
  source: ReviewSource;
}

export interface ReviewProvider {
  generate(input: ReviewGenerationInput): Promise<ReviewData>;
}

// ---- Rule-based stub provider ----
//
// Deterministic so it can be asserted in verification without any network.
// Uses JD keywords to build question-review prompts, and derives an improvement
// plan from the gap between JD requirements and resume skills.

function stubGenerate(input: ReviewGenerationInput): ReviewData {
  const { job, resumeSkills } = input;
  const jdTokens = [...new Set(tokenize(job.jd))];
  const skillSet = new Set(resumeSkills.map((skill) => skill.toLowerCase()));

  const keywordTokens = jdTokens.filter((token) => /[a-z0-9]/i.test(token));

  const questions = keywordTokens.slice(0, 5).map((token) => ({
    topic: token,
    question: `回顾面试中关于「${token}」的问题，你的回答是否覆盖了核心考点？`,
  }));

  if (questions.length === 0) {
    questions.push({
      topic: job.title || "岗位复盘",
      question: `回顾本次「${job.title || "岗位"}」面试，哪些问题回答得不够充分？`,
    });
  }

  // Improvement plan: JD terms not covered by the resume become gaps to close.
  const gaps = keywordTokens.filter((token) => !skillSet.has(token)).slice(0, 3);
  const improvementPlan = gaps.map((token) => ({
    title: `补强「${token}」`,
    detail: `JD 要求「${token}」，简历尚未覆盖，建议补充相关项目或系统学习。`,
    status: "待开始",
  }));

  if (improvementPlan.length === 0) {
    improvementPlan.push({
      title: "沉淀面试问答",
      detail: "把本次面试的高频问题整理成 STAR 结构的标准回答。",
      status: "待开始",
    });
  }

  return { records: [], questions, improvementPlan };
}

export const stubReviewProvider: ReviewProvider = {
  generate: async (input) => stubGenerate(input),
};

// ---- LLM provider ----

function buildPrompt(input: ReviewGenerationInput): string {
  return [
    "你是一个面试复盘助手。基于以下岗位和简历数据，输出一段 JSON。",
    "JSON 必须包含三个字段：",
    "- records: 数组，本次固定返回空数组 []（真实面试记录由用户自己填写）",
    "- questions: 数组，每项 { topic: 字符串, question: 字符串 }（值得复盘的问题）",
    "- improvementPlan: 数组，每项 { title: 字符串, detail: 字符串, status: 字符串 }",
    "improvementPlan 的 status 使用「待开始」「进行中」「已完成」之一。",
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

async function llmGenerate(input: ReviewGenerationInput): Promise<ReviewData> {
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

  const result = validateReviewInput(parsed);
  if (!result.ok || !result.data) {
    throw new LlmError(`LLM 输出校验失败：${result.errors.join("；")}`);
  }
  return result.data;
}

export const llmReviewProvider: ReviewProvider = {
  generate: llmGenerate,
};

// ---- Provider resolution ----

export function resolveReviewProvider(): {
  provider: ReviewProvider;
  source: GenerationSource;
} {
  return resolveProvider(llmReviewProvider, stubReviewProvider);
}

// ---- Input assembly ----

export async function buildReviewInput(
  userId: string,
  jobId: string,
): Promise<ReviewGenerationInput | null> {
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

// ---- Top-level generation entry ----

export async function generateReview(
  userId: string,
  jobId: string,
): Promise<ReviewGenerationResult | null> {
  const input = await buildReviewInput(userId, jobId);
  if (!input) return null;

  const { provider, source } = resolveReviewProvider();
  const data = await provider.generate(input);
  return { data, source };
}
