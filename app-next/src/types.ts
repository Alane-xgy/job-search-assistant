export type JobStatus =
  | "NOT_APPLIED"
  | "APPLIED"
  | "WRITTEN_TEST"
  | "INTERVIEW"
  | "OFFER"
  | "REJECTED";

export interface EvidenceItem {
  type: string;
  title: string;
  quote: string;
  relevance: string;
}

export interface PrepItem {
  title: string;
  detail: string;
  priority: "high" | "normal";
}

export interface Job {
  id: string;
  title: string;
  company: string;
  city: string;
  salary: string;
  status: JobStatus;
  matchScore: number;
  jd: string;
  summary: string;
  strengths: string[];
  risks: string[];
  evidence: EvidenceItem[];
  prep: PrepItem[];
}

export interface ResumeVersion {
  name: string;
  target: string;
  score: string;
  updated: string;
  status: string;
}

export interface ProjectExperience {
  title: string;
  tags: string[];
  detail: string;
}

export interface AnalysisKeyword {
  label: string;
  weight: string;
  score: number;
}

export interface AnalysisCitation {
  source: string;
  quote: string;
  reason: string;
  // RAG traceability: set when the citation is bound to a real evidence chunk.
  // sourceId is the EvidenceChunk id; sourceType echoes its kind. Absent/empty
  // means model-generated weak evidence (待验证).
  sourceId?: string;
  sourceType?: string;
}

export interface UpcomingInterview {
  role: string;
  company: string;
  time: string;
  round: string;
  focus: string;
}

export interface InterviewQuestion {
  topic: string;
  question: string;
  level: string;
}

export interface ReviewRecord {
  company: string;
  role: string;
  round: string;
  result: string;
  score: string;
  issue: string;
}

export interface ReviewQuestion {
  topic: string;
  question: string;
}

export interface ImprovementItem {
  title: string;
  detail: string;
  status: string;
}

export type PageId = "dashboard" | "resume" | "analysis" | "interview" | "review";

export interface PageContent {
  kicker: string;
  title: string;
  action: string;
  insightTitle: string;
  insightBadge: string;
  score: number;
  summary: string;
  evidence?: EvidenceItem[];
  prep?: PrepItem[];
}
