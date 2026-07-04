import { readFileSync } from "node:fs";

function read(path) {
  return readFileSync(new URL(path, import.meta.url), "utf8");
}

function assertIncludes(content, needle, label) {
  if (!content.includes(needle)) {
    throw new Error(`${label}: missing "${needle}"`);
  }
}

function assertExcludes(content, needle, label) {
  if (content.includes(needle)) {
    throw new Error(`${label}: should not include "${needle}"`);
  }
}

const html = read("./index.html");
const css = read("./styles.css");
const js = read("./app.js");

[
  ["AI 实习求职助手", "product name"],
  ["岗位追踪", "job tracking navigation"],
  ['data-page-target="dashboard"', "dashboard nav target"],
  ['data-page-target="resume"', "resume nav target"],
  ['data-page-target="analysis"', "analysis nav target"],
  ['data-page-target="interview"', "interview nav target"],
  ['data-page-target="review"', "review nav target"],
  ['data-page="dashboard"', "dashboard page"],
  ['data-page="resume"', "resume page"],
  ['data-page="analysis"', "analysis page"],
  ['data-page="interview"', "interview page"],
  ['data-page="review"', "review page"],
  ["AI 匹配分析", "AI match panel"],
  ["简历证据", "RAG evidence panel"],
  ["面试准备", "interview prep area"],
  ["简历版本", "resume page versions"],
  ["项目经历", "resume page experiences"],
  ["岗位匹配报告", "analysis page report"],
  ["引用来源", "analysis page citations"],
  ["即将面试", "interview page upcoming"],
  ["AI 面试题", "interview page questions"],
  ["面试记录", "review page records"],
  ["改进计划", "review page improvement plan"],
  ["data-job-list", "interactive job list"],
].forEach(([needle, label]) => assertIncludes(html, needle, label));

[
  "--color-canvas: #F7F7F5",
  "--color-primary: #0A84FF",
  "--color-ai: #5856D6",
  ".app-shell",
  ".insight-panel",
  ".prototype-page",
  ".prototype-page.active",
  ".page-layout",
  ".data-table",
  "@media (max-width: 900px)",
].forEach((needle) => assertIncludes(css, needle, "style system"));

[
  "const jobs =",
  "const pageContent",
  "const mainWorkspace",
  "renderJobs",
  "selectJob",
  "switchPage",
  "resetPageScroll",
  "updateLocationHash",
  "window.history.replaceState",
  "window.scrollTo({ top: 0, left: 0, behavior: \"auto\" })",
  "renderResumePage",
  "renderAnalysisPage",
  "renderInterviewPage",
  "renderReviewPage",
  "filterJobs",
  "matchScore",
].forEach((needle) => assertIncludes(js, needle, "interaction script"));

[
  "window.location.hash = pageId",
].forEach((needle) => assertExcludes(js, needle, "navigation scroll behavior"));

console.log("Prototype verification passed.");
