import type { EvidenceItem, Job, JobStatus, PrepItem } from "@/types";

// The DB stores composite AI fields as JSON strings (SQLite has no array/JSON
// columns). These helpers convert between the raw Prisma row and the fully
// typed Job the frontend expects, and validate untrusted API input.

export const JOB_STATUSES: JobStatus[] = [
  "NOT_APPLIED",
  "APPLIED",
  "WRITTEN_TEST",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
];

// Shape of the Prisma Job row (JSON fields still encoded as strings).
export interface JobRow {
  id: string;
  title: string;
  company: string;
  city: string;
  salary: string;
  status: string;
  matchScore: number;
  jd: string;
  summary: string;
  strengths: string;
  risks: string;
  evidence: string;
  prep: string;
  sortOrder: number;
}

function parseArray<T>(raw: string, fallback: T[] = []): T[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

/** Prisma row -> typed Job for the frontend. */
export function rowToJob(row: JobRow): Job {
  return {
    id: row.id,
    title: row.title,
    company: row.company,
    city: row.city,
    salary: row.salary,
    status: (JOB_STATUSES.includes(row.status as JobStatus)
      ? row.status
      : "NOT_APPLIED") as JobStatus,
    matchScore: row.matchScore,
    jd: row.jd,
    summary: row.summary,
    strengths: parseArray<string>(row.strengths),
    risks: parseArray<string>(row.risks),
    evidence: parseArray<EvidenceItem>(row.evidence),
    prep: parseArray<PrepItem>(row.prep),
  };
}

// ---- Input validation for POST / PATCH ----

export interface JobInput {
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

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  data?: JobInput;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

function asEvidence(value: unknown): EvidenceItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    .map((v) => ({
      type: asString(v.type),
      title: asString(v.title),
      quote: asString(v.quote),
      relevance: asString(v.relevance),
    }));
}

function asPrep(value: unknown): PrepItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is Record<string, unknown> => typeof v === "object" && v !== null)
    .map((v) => ({
      title: asString(v.title),
      detail: asString(v.detail),
      priority: v.priority === "high" ? "high" : "normal",
    }));
}

/**
 * Validate and normalize a create/update payload. `partial` allows PATCH to
 * omit fields; only the required fields for a fresh create are checked when
 * partial is false.
 */
export function validateJobInput(
  body: unknown,
  { partial = false }: { partial?: boolean } = {},
): ValidationResult {
  const errors: string[] = [];
  if (typeof body !== "object" || body === null) {
    return { ok: false, errors: ["请求体必须是 JSON 对象"] };
  }
  const b = body as Record<string, unknown>;

  const title = asString(b.title).trim();
  const company = asString(b.company).trim();
  const city = asString(b.city).trim();

  if (!partial || b.title !== undefined) {
    if (!title) errors.push("岗位名称不能为空");
  }
  if (!partial || b.company !== undefined) {
    if (!company) errors.push("公司名称不能为空");
  }
  if (!partial || b.city !== undefined) {
    if (!city) errors.push("城市不能为空");
  }

  let status: JobStatus = "NOT_APPLIED";
  if (b.status !== undefined) {
    if (JOB_STATUSES.includes(b.status as JobStatus)) {
      status = b.status as JobStatus;
    } else {
      errors.push("状态取值非法");
    }
  }

  let matchScore = 0;
  if (b.matchScore !== undefined) {
    const n = Number(b.matchScore);
    if (Number.isFinite(n) && n >= 0 && n <= 100) {
      matchScore = Math.round(n);
    } else {
      errors.push("匹配度必须是 0-100 的数字");
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    data: {
      title,
      company,
      city,
      salary: asString(b.salary),
      status,
      matchScore,
      jd: asString(b.jd),
      summary: asString(b.summary),
      strengths: asStringArray(b.strengths),
      risks: asStringArray(b.risks),
      evidence: asEvidence(b.evidence),
      prep: asPrep(b.prep),
    },
  };
}

/** Typed JobInput -> Prisma row fields (JSON-encode composite arrays). */
export function jobInputToRow(input: JobInput) {
  return {
    title: input.title,
    company: input.company,
    city: input.city,
    salary: input.salary,
    status: input.status,
    matchScore: input.matchScore,
    jd: input.jd,
    summary: input.summary,
    strengths: JSON.stringify(input.strengths),
    risks: JSON.stringify(input.risks),
    evidence: JSON.stringify(input.evidence),
    prep: JSON.stringify(input.prep),
  };
}

/** Same as jobInputToRow but only for the fields present in a PATCH body. */
export function partialInputToRow(body: unknown): Record<string, unknown> {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<
    string,
    unknown
  >;
  const row: Record<string, unknown> = {};
  if (b.title !== undefined) row.title = asString(b.title).trim();
  if (b.company !== undefined) row.company = asString(b.company).trim();
  if (b.city !== undefined) row.city = asString(b.city).trim();
  if (b.salary !== undefined) row.salary = asString(b.salary);
  if (b.status !== undefined) row.status = b.status;
  if (b.matchScore !== undefined) row.matchScore = Math.round(Number(b.matchScore));
  if (b.jd !== undefined) row.jd = asString(b.jd);
  if (b.summary !== undefined) row.summary = asString(b.summary);
  if (b.strengths !== undefined) row.strengths = JSON.stringify(asStringArray(b.strengths));
  if (b.risks !== undefined) row.risks = JSON.stringify(asStringArray(b.risks));
  if (b.evidence !== undefined) row.evidence = JSON.stringify(asEvidence(b.evidence));
  if (b.prep !== undefined) row.prep = JSON.stringify(asPrep(b.prep));
  return row;
}
