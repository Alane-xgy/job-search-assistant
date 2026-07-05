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

const ordered = [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }];

export async function getAnalysisData(): Promise<AnalysisData> {
  const [keywords, recommendations, citations] = await Promise.all([
    prisma.analysisKeyword.findMany({ orderBy: ordered }),
    prisma.analysisRecommendation.findMany({ orderBy: ordered }),
    prisma.analysisCitation.findMany({ orderBy: ordered }),
  ]);

  return {
    keywords: keywords.map(({ label, weight, score }) => ({ label, weight, score })),
    recommendations: recommendations.map((item) => item.text),
    citations: citations.map(({ source, quote, reason }) => ({ source, quote, reason })),
  };
}

export async function getInterviewData(): Promise<InterviewData> {
  const [upcomingInterviews, questions, focusItems] = await Promise.all([
    prisma.upcomingInterview.findMany({ orderBy: ordered }),
    prisma.interviewQuestion.findMany({ orderBy: ordered }),
    prisma.interviewFocusItem.findMany({ orderBy: ordered }),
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

export async function getReviewData(): Promise<ReviewData> {
  const [records, questions, improvementPlan] = await Promise.all([
    prisma.reviewRecord.findMany({ orderBy: ordered }),
    prisma.reviewQuestion.findMany({ orderBy: ordered }),
    prisma.improvementItem.findMany({ orderBy: ordered }),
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

export async function getWorkbenchData(): Promise<WorkbenchData> {
  const [analysis, interview, review] = await Promise.all([
    getAnalysisData(),
    getInterviewData(),
    getReviewData(),
  ]);

  return { analysis, interview, review };
}
