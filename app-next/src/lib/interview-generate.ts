import type { InterviewData } from "@/lib/workbench-data";
import { validateInterviewInput } from "@/lib/workbench-data";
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

// Structured AI interview-prep generation.
//
// Mirrors analysis-generate.ts: generation only *produces* an InterviewData
// preview and never writes to the database. The client loads the preview into
// the existing InterviewEditor and the user saves it through the already-
// verified PUT /api/workbench/interview.
//
// Only `questions` and `focusItems` are generated. `upcomingInterviews` is the
// user's own schedule and must not be invented by the model, so it stays empty
// and the user fills it in.

export interface InterviewGenerationInput {
  job: Job;
  resumeSkills: string[];
  resumeProjects: { title: string; detail: string; tags: string[] }[];
}

export type InterviewSource = GenerationSource;

export interface InterviewGenerationResult {
  data: InterviewData;
  source: InterviewSource;
}

export interface InterviewProvider {
  generate(input: InterviewGenerationInput): Promise<InterviewData>;
}

// ---- Rule-based stub provider ----
//
// Deterministic so it can be asserted in verification without any network.
// Intersects JD tokens with resume skills/project tags to derive likely exam
// topics, generates one question per topic, and turns uncovered JD terms into
// review focus items.

function stubGenerate(input: InterviewGenerationInput): InterviewData {
  const { job, resumeSkills, resumeProjects } = input;
  const jdTokens = new Set(tokenize(job.jd));

  const projectTags = resumeProjects.flatMap((project) => project.tags);
  const pool = [...resumeSkills, ...projectTags]
    .map((item) => item.trim())
    .filter(Boolean);

  // De-duplicate the candidate topic pool case-insensitively while keeping order.
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const item of pool) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      topics.push(item);
    }
  }

  const covered = topics.filter((topic) => jdTokens.has(topic.toLowerCase()));
  const primary = covered.length > 0 ? covered : topics;

  const questions = primary.slice(0, 6).map((topic) => {
    const hit = jdTokens.has(topic.toLowerCase());
    return {
      topic,
      question: `请结合项目经历说明你在「${topic}」方面的实践，以及如何应用到「${job.title}」。`,
      level: hit ? "中高" : "基础",
    };
  });

  if (questions.length === 0) {
    questions.push({
      topic: job.title || "岗位匹配",
      question: `围绕「${job.title || "该岗位"}」的核心职责，准备一个你最有代表性的项目讲解。`,
      level: "基础",
    });
  }

  // Focus items: JD terms not covered by the resume, plus a general reminder.
  const coveredSet = new Set(topics.map((topic) => topic.toLowerCase()));
  const focusItems: string[] = [];
  for (const token of jdTokens) {
    if (!coveredSet.has(token) && /[a-z0-9]/i.test(token)) {
      focusItems.push(`复习「${token}」相关知识，JD 中提到但简历未覆盖。`);
    }
    if (focusItems.length >= 3) break;
  }
  focusItems.push("准备 STAR 结构的项目复盘，突出可量化的产出。");

  return { upcomingInterviews: [], questions, focusItems };
}

export const stubInterviewProvider: InterviewProvider = {
  generate: async (input) => stubGenerate(input),
};

// ---- LLM provider ----

function buildPrompt(input: InterviewGenerationInput): string {
  return [
    "你是一个面试准备助手。基于以下岗位和简历数据，输出一段 JSON。",
    "JSON 必须包含三个字段：",
    "- upcomingInterviews: 数组，本次固定返回空数组 []（面试日程由用户自己填写）",
    "- questions: 数组，每项 { topic: 字符串, question: 字符串, level: 字符串 }",
    "- focusItems: 字符串数组（复习重点）",
    "questions 要贴合岗位描述与简历，考察点具体、可回答。",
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

async function llmGenerate(input: InterviewGenerationInput): Promise<InterviewData> {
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

  const result = validateInterviewInput(parsed);
  if (!result.ok || !result.data) {
    throw new LlmError(`LLM 输出校验失败：${result.errors.join("；")}`);
  }
  return result.data;
}

export const llmInterviewProvider: InterviewProvider = {
  generate: llmGenerate,
};

// ---- Provider resolution ----

export function resolveInterviewProvider(): {
  provider: InterviewProvider;
  source: GenerationSource;
} {
  return resolveProvider(llmInterviewProvider, stubInterviewProvider);
}

// ---- Input assembly ----

export async function buildInterviewInput(
  userId: string,
  jobId: string,
): Promise<InterviewGenerationInput | null> {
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

export async function generateInterview(
  userId: string,
  jobId: string,
): Promise<InterviewGenerationResult | null> {
  const input = await buildInterviewInput(userId, jobId);
  if (!input) return null;

  const { provider, source } = resolveInterviewProvider();
  const data = await provider.generate(input);
  return { data, source };
}
