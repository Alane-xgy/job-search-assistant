import type { JobInput } from "@/lib/job-serialize";
import { JOB_STATUSES } from "@/lib/job-serialize";
import type { ProjectExperience, ReviewQuestion, ReviewRecord } from "@/types";
import type { ResumeData } from "@/lib/resume-data";
import type { ReviewData } from "@/lib/workbench-data";

// Rule-based text -> structured preview parsing for the import flow.
//
// Parsing only *produces a preview*; it never writes to the database. The
// import UI lets the user edit the preview and then appends it to existing
// data through the already-verified write endpoints. The `ParseProvider`
// boundary lets a future LLM implementation replace these rules without
// touching routes or UI.

export interface ResumeParsePreview {
  projectExperiences: ProjectExperience[];
  skillTags: string[];
}

export interface JobParsePreview {
  title: string;
  company: string;
  city: string;
  jd: string;
}

export interface ReviewParsePreview {
  records: ReviewRecord[];
  questions: ReviewQuestion[];
}

export interface ParseProvider {
  parseResume(text: string): ResumeParsePreview;
  parseJd(text: string): JobParsePreview;
  parseInterview(text: string): ReviewParsePreview;
}

// ---- Shared text helpers ----

function normalizeLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function stripBullet(line: string): string {
  return line.replace(/^[-*•·●▪◦o\s]+/, "").trim();
}

function splitInlineList(value: string): string[] {
  return value
    .split(/[,，、;；/|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(item);
    }
  }
  return result;
}

// A line is treated as a section heading when it matches a known label,
// optionally followed by a colon. Headings never become content themselves.
const SKILL_HEADINGS = /^(技能|技术栈|专业技能|skills?|technical skills?)\s*[:：]?\s*$/i;
const PROJECT_HEADINGS = /^(项目经历|项目经验|项目|实习经历|工作经历|projects?|experience)\s*[:：]?\s*$/i;

function isHeading(line: string, pattern: RegExp): boolean {
  return pattern.test(line);
}

function isAnyHeading(line: string): boolean {
  return (
    isHeading(line, SKILL_HEADINGS) ||
    isHeading(line, PROJECT_HEADINGS) ||
    /^(教育背景|教育经历|自我评价|荣誉|证书|education|summary|profile)\s*[:：]?\s*$/i.test(line)
  );
}

// ---- Resume parsing ----
//
// Heuristics: lines under a "技能/skills" heading (or an inline "技能: a, b")
// become skill tags; blocks under a "项目/experience" heading become project
// experiences, where the first line of a block is the title and following
// bullet lines are joined into the detail.

function parseResumeRules(text: string): ResumeParsePreview {
  const lines = normalizeLines(text);
  const skillTags: string[] = [];
  const projectExperiences: ProjectExperience[] = [];

  type Mode = "none" | "skills" | "projects";
  let mode: Mode = "none";
  let current: { title: string; detailParts: string[] } | null = null;

  function flushProject() {
    if (current && current.title) {
      const detail = current.detailParts.join(" ").trim();
      projectExperiences.push({
        title: current.title,
        detail: detail || current.title,
        tags: [],
      });
    }
    current = null;
  }

  for (const rawLine of lines) {
    // Inline "技能: a, b, c" captures tags regardless of current mode.
    const inlineSkill = rawLine.match(
      /^(技能|技术栈|专业技能|skills?)\s*[:：]\s*(.+)$/i,
    );
    if (inlineSkill && inlineSkill[2]) {
      skillTags.push(...splitInlineList(inlineSkill[2]));
      continue;
    }

    if (isHeading(rawLine, SKILL_HEADINGS)) {
      flushProject();
      mode = "skills";
      continue;
    }
    if (isHeading(rawLine, PROJECT_HEADINGS)) {
      flushProject();
      mode = "projects";
      continue;
    }
    if (isAnyHeading(rawLine)) {
      // A different known heading ends the current section.
      flushProject();
      mode = "none";
      continue;
    }

    if (mode === "skills") {
      skillTags.push(...splitInlineList(stripBullet(rawLine)));
      continue;
    }

    if (mode === "projects") {
      const content = stripBullet(rawLine);
      const isBullet = rawLine !== content; // had a bullet marker
      if (!current || (!isBullet && current.detailParts.length > 0)) {
        // A non-bullet line after we already collected detail starts a new
        // project block; the first line of each block is its title.
        flushProject();
        current = { title: content, detailParts: [] };
      } else if (!current.title) {
        current.title = content;
      } else {
        current.detailParts.push(content);
      }
    }
  }

  flushProject();

  return {
    projectExperiences,
    skillTags: dedupe(skillTags),
  };
}

// ---- JD parsing ----
//
// Heuristics: the whole text is preserved as `jd`. The first non-empty line is
// treated as the role title, and inline "公司: X" / "城市: X" labels are picked
// up when present. Missing fields stay empty for the user to fill in.

function matchLabeled(lines: string[], pattern: RegExp): string {
  for (const line of lines) {
    const match = line.match(pattern);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return "";
}

function parseJdRules(text: string): JobParsePreview {
  const lines = normalizeLines(text);
  const jd = text.trim();

  const labeledTitle = matchLabeled(lines, /^(?:职位|岗位|职位名称|title)\s*[:：]\s*(.+)$/i);
  const company = matchLabeled(lines, /^(?:公司|公司名称|企业|company)\s*[:：]\s*(.+)$/i);
  const city = matchLabeled(lines, /^(?:城市|工作地点|地点|地址|city|location)\s*[:：]\s*(.+)$/i);

  const title = labeledTitle || (lines[0] ?? "");

  return { title, company, city, jd };
}

// ---- Interview record parsing ----
//
// Heuristics: lines starting with a question marker ("Q:", "问:", "问题:", or a
// line ending in "?") become review questions. A leading "公司: X" / "岗位: X"
// pair builds a single review record so the user can attach context.

function parseInterviewRules(text: string): ReviewParsePreview {
  const lines = normalizeLines(text);
  const questions: ReviewQuestion[] = [];
  const records: ReviewRecord[] = [];

  const company = matchLabeled(lines, /^(?:公司|公司名称|企业|company)\s*[:：]\s*(.+)$/i);
  const role = matchLabeled(lines, /^(?:岗位|职位|role)\s*[:：]\s*(.+)$/i);
  const round = matchLabeled(lines, /^(?:轮次|面试轮次|round)\s*[:：]\s*(.+)$/i);
  const result = matchLabeled(lines, /^(?:结果|面试结果|result)\s*[:：]\s*(.+)$/i);

  if (company || role) {
    records.push({
      company: company || "待补充",
      role: role || "待补充",
      round: round || "待补充",
      result: result || "待反馈",
      score: "待评估",
      issue: "待复盘",
    });
  }

  for (const rawLine of lines) {
    const explicit = rawLine.match(/^(?:Q\d*|问题?\d*)\s*[:：.、]\s*(.+)$/i);
    if (explicit && explicit[1]) {
      questions.push({ topic: "面试提问", question: explicit[1].trim() });
      continue;
    }
    const content = stripBullet(rawLine);
    if (/[?？]\s*$/.test(content) && content.length > 1) {
      questions.push({ topic: "面试提问", question: content });
    }
  }

  return { records, questions };
}

export const ruleBasedProvider: ParseProvider = {
  parseResume: parseResumeRules,
  parseJd: parseJdRules,
  parseInterview: parseInterviewRules,
};

// The active provider. Swap this for an LLM-backed provider later without
// changing routes or UI.
export const parseProvider: ParseProvider = ruleBasedProvider;

// ---- Append-merge helpers (append, never overwrite) ----
//
// Confirmed previews are merged into the user's *current* data client-side and
// then saved through the existing write endpoints. These helpers keep the merge
// logic pure and testable: existing rows are kept, preview rows are appended,
// and skill tags are de-duplicated case-insensitively.

export function mergeResumePreview(
  current: ResumeData,
  preview: ResumeParsePreview,
): ResumeData {
  return {
    resumeVersions: current.resumeVersions,
    projectExperiences: [
      ...current.projectExperiences,
      ...preview.projectExperiences,
    ],
    skillTags: dedupe([...current.skillTags, ...preview.skillTags]),
  };
}

export function mergeReviewPreview(
  current: ReviewData,
  preview: ReviewParsePreview,
): ReviewData {
  return {
    records: [...current.records, ...preview.records],
    questions: [...current.questions, ...preview.questions],
    improvementPlan: current.improvementPlan,
  };
}

export function jobPreviewToInput(preview: JobParsePreview): JobInput {
  return {
    title: preview.title,
    company: preview.company,
    city: preview.city,
    salary: "",
    status: JOB_STATUSES[0],
    matchScore: 0,
    jd: preview.jd,
    summary: "",
    strengths: [],
    risks: [],
    evidence: [],
    prep: [],
  };
}
