import type {
  AnalysisCitation,
  AnalysisKeyword,
  ImprovementItem,
  InterviewQuestion,
  ReviewQuestion,
  ReviewRecord,
  UpcomingInterview,
} from "@/types";
import { prisma } from "@/lib/prisma";

export interface AnalysisData {
  keywords: AnalysisKeyword[];
  recommendations: string[];
  citations: AnalysisCitation[];
}

export interface InterviewData {
  upcomingInterviews: UpcomingInterview[];
  questions: InterviewQuestion[];
  focusItems: string[];
}

export interface ReviewData {
  records: ReviewRecord[];
  questions: ReviewQuestion[];
  improvementPlan: ImprovementItem[];
}

export interface WorkbenchData {
  analysis: AnalysisData;
  interview: InterviewData;
  review: ReviewData;
}

export interface WorkbenchValidationResult<T> {
  ok: boolean;
  errors: string[];
  data?: T;
}

const ordered = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readArray(value: unknown, fieldName: string, errors: string[]): unknown[] {
  if (!Array.isArray(value)) {
    errors.push(`${fieldName} 必须是数组`);
    return [];
  }

  return value;
}

function readRequiredString(value: unknown, fieldName: string, errors: string[]): string {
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

function readScore(value: unknown, fieldName: string, errors: string[]): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    errors.push(`${fieldName} 必须是整数`);
    return 0;
  }

  if (value < 0 || value > 100) {
    errors.push(`${fieldName} 必须在 0 到 100 之间`);
  }
  return value;
}

function readStringList(value: unknown, fieldName: string, errors: string[]): string[] {
  return readArray(value, fieldName, errors)
    .map((item, index) => readRequiredString(item, `${fieldName}[${index}]`, errors))
    .filter(Boolean);
}

// Optional string: absent/undefined is fine (returns undefined); if present it
// must be a string. Used for the citation RAG traceability fields.
function readOptionalString(value: unknown, fieldName: string, errors: string[]): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    errors.push(`${fieldName} 必须是字符串`);
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function validateAnalysisInput(body: unknown): WorkbenchValidationResult<AnalysisData> {
  if (!isRecord(body)) {
    return { ok: false, errors: ["请求体必须是 JSON 对象"] };
  }

  const errors: string[] = [];
  const keywords = readArray(body.keywords, "keywords", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`keywords[${index}] 必须是对象`);
      return [];
    }

    return [
      {
        label: readRequiredString(item.label, `keywords[${index}].label`, errors),
        weight: readRequiredString(item.weight, `keywords[${index}].weight`, errors),
        score: readScore(item.score, `keywords[${index}].score`, errors),
      },
    ];
  });
  const recommendations = readStringList(body.recommendations, "recommendations", errors);
  const citations = readArray(body.citations, "citations", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`citations[${index}] 必须是对象`);
      return [];
    }

    // sourceId / sourceType are optional RAG traceability anchors: present only
    // when the citation is bound to a real evidence chunk. They pass through
    // unchanged so a traceable citation survives save/read.
    const sourceId = readOptionalString(item.sourceId, `citations[${index}].sourceId`, errors);
    const sourceType = readOptionalString(item.sourceType, `citations[${index}].sourceType`, errors);
    return [
      {
        source: readRequiredString(item.source, `citations[${index}].source`, errors),
        quote: readRequiredString(item.quote, `citations[${index}].quote`, errors),
        reason: readRequiredString(item.reason, `citations[${index}].reason`, errors),
        ...(sourceId ? { sourceId } : {}),
        ...(sourceType ? { sourceType } : {}),
      },
    ];
  });

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { keywords, recommendations, citations } };
}

export function validateInterviewInput(body: unknown): WorkbenchValidationResult<InterviewData> {
  if (!isRecord(body)) {
    return { ok: false, errors: ["请求体必须是 JSON 对象"] };
  }

  const errors: string[] = [];
  const upcomingInterviews = readArray(body.upcomingInterviews, "upcomingInterviews", errors).flatMap(
    (item, index) => {
      if (!isRecord(item)) {
        errors.push(`upcomingInterviews[${index}] 必须是对象`);
        return [];
      }

      return [
        {
          role: readRequiredString(item.role, `upcomingInterviews[${index}].role`, errors),
          company: readRequiredString(item.company, `upcomingInterviews[${index}].company`, errors),
          time: readRequiredString(item.time, `upcomingInterviews[${index}].time`, errors),
          round: readRequiredString(item.round, `upcomingInterviews[${index}].round`, errors),
          focus: readRequiredString(item.focus, `upcomingInterviews[${index}].focus`, errors),
        },
      ];
    },
  );
  const questions = readArray(body.questions, "questions", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`questions[${index}] 必须是对象`);
      return [];
    }

    return [
      {
        topic: readRequiredString(item.topic, `questions[${index}].topic`, errors),
        question: readRequiredString(item.question, `questions[${index}].question`, errors),
        level: readRequiredString(item.level, `questions[${index}].level`, errors),
      },
    ];
  });
  const focusItems = readStringList(body.focusItems, "focusItems", errors);

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { upcomingInterviews, questions, focusItems } };
}

export function validateReviewInput(body: unknown): WorkbenchValidationResult<ReviewData> {
  if (!isRecord(body)) {
    return { ok: false, errors: ["请求体必须是 JSON 对象"] };
  }

  const errors: string[] = [];
  const records = readArray(body.records, "records", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`records[${index}] 必须是对象`);
      return [];
    }

    return [
      {
        company: readRequiredString(item.company, `records[${index}].company`, errors),
        role: readRequiredString(item.role, `records[${index}].role`, errors),
        round: readRequiredString(item.round, `records[${index}].round`, errors),
        result: readRequiredString(item.result, `records[${index}].result`, errors),
        score: readRequiredString(item.score, `records[${index}].score`, errors),
        issue: readRequiredString(item.issue, `records[${index}].issue`, errors),
      },
    ];
  });
  const questions = readArray(body.questions, "questions", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`questions[${index}] 必须是对象`);
      return [];
    }

    return [
      {
        topic: readRequiredString(item.topic, `questions[${index}].topic`, errors),
        question: readRequiredString(item.question, `questions[${index}].question`, errors),
      },
    ];
  });
  const improvementPlan = readArray(body.improvementPlan, "improvementPlan", errors).flatMap(
    (item, index) => {
      if (!isRecord(item)) {
        errors.push(`improvementPlan[${index}] 必须是对象`);
        return [];
      }

      return [
        {
          title: readRequiredString(item.title, `improvementPlan[${index}].title`, errors),
          detail: readRequiredString(item.detail, `improvementPlan[${index}].detail`, errors),
          status: readRequiredString(item.status, `improvementPlan[${index}].status`, errors),
        },
      ];
    },
  );

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { records, questions, improvementPlan } };
}

export async function getAnalysisData(userId: string): Promise<AnalysisData> {
  const [keywords, recommendations, citations] = await Promise.all([
    prisma.analysisKeyword.findMany({ where: { userId }, orderBy: ordered }),
    prisma.analysisRecommendation.findMany({ where: { userId }, orderBy: ordered }),
    prisma.analysisCitation.findMany({ where: { userId }, orderBy: ordered }),
  ]);

  return {
    keywords: keywords.map(({ label, weight, score }) => ({ label, weight, score })),
    recommendations: recommendations.map((item) => item.text),
    citations: citations.map(({ source, quote, reason, sourceId, sourceType }) => ({
      source,
      quote,
      reason,
      ...(sourceId ? { sourceId } : {}),
      ...(sourceType ? { sourceType } : {}),
    })),
  };
}

export async function getInterviewData(userId: string): Promise<InterviewData> {
  const [upcomingInterviews, questions, focusItems] = await Promise.all([
    prisma.upcomingInterview.findMany({ where: { userId }, orderBy: ordered }),
    prisma.interviewQuestion.findMany({ where: { userId }, orderBy: ordered }),
    prisma.interviewFocusItem.findMany({ where: { userId }, orderBy: ordered }),
  ]);

  return {
    upcomingInterviews: upcomingInterviews.map(({ role, company, time, round, focus }) => ({
      role,
      company,
      time,
      round,
      focus,
    })),
    questions: questions.map(({ topic, question, level }) => ({ topic, question, level })),
    focusItems: focusItems.map((item) => item.text),
  };
}

export async function getReviewData(userId: string): Promise<ReviewData> {
  const [records, questions, improvementPlan] = await Promise.all([
    prisma.reviewRecord.findMany({ where: { userId }, orderBy: ordered }),
    prisma.reviewQuestion.findMany({ where: { userId }, orderBy: ordered }),
    prisma.improvementItem.findMany({ where: { userId }, orderBy: ordered }),
  ]);

  return {
    records: records.map(({ company, role, round, result, score, issue }) => ({
      company,
      role,
      round,
      result,
      score,
      issue,
    })),
    questions: questions.map(({ topic, question }) => ({ topic, question })),
    improvementPlan: improvementPlan.map(({ title, detail, status }) => ({
      title,
      detail,
      status,
    })),
  };
}

export async function getWorkbenchData(userId: string): Promise<WorkbenchData> {
  const [analysis, interview, review] = await Promise.all([
    getAnalysisData(userId),
    getInterviewData(userId),
    getReviewData(userId),
  ]);

  return { analysis, interview, review };
}

export async function saveAnalysisData(userId: string, input: AnalysisData): Promise<AnalysisData> {
  await prisma.$transaction(async (tx) => {
    await tx.analysisCitation.deleteMany({ where: { userId } });
    await tx.analysisRecommendation.deleteMany({ where: { userId } });
    await tx.analysisKeyword.deleteMany({ where: { userId } });

    if (input.keywords.length > 0) {
      await tx.analysisKeyword.createMany({
        data: input.keywords.map((item, index) => ({
          userId,
          label: item.label,
          weight: item.weight,
          score: item.score,
          sortOrder: index,
        })),
      });
    }

    if (input.recommendations.length > 0) {
      await tx.analysisRecommendation.createMany({
        data: input.recommendations.map((text, index) => ({
          userId,
          text,
          sortOrder: index,
        })),
      });
    }

    if (input.citations.length > 0) {
      await tx.analysisCitation.createMany({
        data: input.citations.map((item, index) => ({
          userId,
          source: item.source,
          quote: item.quote,
          reason: item.reason,
          sourceId: item.sourceId ?? "",
          sourceType: item.sourceType ?? "",
          sortOrder: index,
        })),
      });
    }
  });

  return getAnalysisData(userId);
}

export async function saveInterviewData(userId: string, input: InterviewData): Promise<InterviewData> {
  await prisma.$transaction(async (tx) => {
    await tx.interviewFocusItem.deleteMany({ where: { userId } });
    await tx.interviewQuestion.deleteMany({ where: { userId } });
    await tx.upcomingInterview.deleteMany({ where: { userId } });

    if (input.upcomingInterviews.length > 0) {
      await tx.upcomingInterview.createMany({
        data: input.upcomingInterviews.map((item, index) => ({
          userId,
          role: item.role,
          company: item.company,
          time: item.time,
          round: item.round,
          focus: item.focus,
          sortOrder: index,
        })),
      });
    }

    if (input.questions.length > 0) {
      await tx.interviewQuestion.createMany({
        data: input.questions.map((item, index) => ({
          userId,
          topic: item.topic,
          question: item.question,
          level: item.level,
          sortOrder: index,
        })),
      });
    }

    if (input.focusItems.length > 0) {
      await tx.interviewFocusItem.createMany({
        data: input.focusItems.map((text, index) => ({
          userId,
          text,
          sortOrder: index,
        })),
      });
    }
  });

  return getInterviewData(userId);
}

export async function saveReviewData(userId: string, input: ReviewData): Promise<ReviewData> {
  await prisma.$transaction(async (tx) => {
    await tx.improvementItem.deleteMany({ where: { userId } });
    await tx.reviewQuestion.deleteMany({ where: { userId } });
    await tx.reviewRecord.deleteMany({ where: { userId } });

    if (input.records.length > 0) {
      await tx.reviewRecord.createMany({
        data: input.records.map((item, index) => ({
          userId,
          company: item.company,
          role: item.role,
          round: item.round,
          result: item.result,
          score: item.score,
          issue: item.issue,
          sortOrder: index,
        })),
      });
    }

    if (input.questions.length > 0) {
      await tx.reviewQuestion.createMany({
        data: input.questions.map((item, index) => ({
          userId,
          topic: item.topic,
          question: item.question,
          sortOrder: index,
        })),
      });
    }

    if (input.improvementPlan.length > 0) {
      await tx.improvementItem.createMany({
        data: input.improvementPlan.map((item, index) => ({
          userId,
          title: item.title,
          detail: item.detail,
          status: item.status,
          sortOrder: index,
        })),
      });
    }
  });

  return getReviewData(userId);
}
