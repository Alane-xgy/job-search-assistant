# Workbench Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add verified write APIs and page-level editing flows for `Analysis`, `Interview`, and `Review` Workbench data.

**Architecture:** Keep the existing aggregate `GET /api/workbench` read contract. Add three module-specific write routes so each page can save only the data it owns: `PUT /api/workbench/analysis`, `PUT /api/workbench/interview`, and `PUT /api/workbench/review`. Reuse the Resume editor pattern: server page loads persisted data, client editor owns draft state, cancel/save, row add/delete, stable ordering, API error display, and `router.refresh()` after save.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6, SQLite, Tailwind, lucide-react icons, existing `npm run verify:api` script.

## Global Constraints

- `app-next/` is the active product app.
- Do not add runtime dependencies.
- Keep this slice focused on Workbench editing only: no upload parsing, real LLM/RAG, authentication, multi-user ownership, or redesign.
- Preserve the existing aggregate `GET /api/workbench` response shape.
- Use module-specific `PUT` routes so saving one Workbench page does not overwrite the other two pages.
- All write helpers must replace their module tables atomically inside one Prisma transaction.
- Validation must trim strings, reject malformed payloads with stable `400` JSON errors, and allow empty arrays so users can clear a section.
- `AnalysisKeyword.score` must be an integer from `0` through `100`.
- All saved list order must follow submitted array order through `sortOrder`.
- `npm run verify:api` must keep using a temporary SQLite database and must not mutate `app-next/prisma/dev.db`.
- Follow test-first implementation: add failing API verification before production code.

---

## File Structure

- Modify `app-next/scripts/verify-api.ts`: add RED/GREEN checks for the three Workbench `PUT` routes, invalid payloads, and aggregate GET round-trips.
- Modify `app-next/src/lib/workbench-data.ts`: add validation helpers and transactional save helpers for Analysis, Interview, and Review.
- Create `app-next/src/app/api/workbench/analysis/route.ts`: `PUT /api/workbench/analysis`.
- Create `app-next/src/app/api/workbench/interview/route.ts`: `PUT /api/workbench/interview`.
- Create `app-next/src/app/api/workbench/review/route.ts`: `PUT /api/workbench/review`.
- Create `app-next/src/app/analysis/AnalysisEditor.tsx`: client editor for keywords, recommendations, and citations.
- Modify `app-next/src/app/analysis/page.tsx`: make it a server data wrapper that passes `initialData` and `loadError`.
- Create `app-next/src/app/interview/InterviewEditor.tsx`: client editor for upcoming interviews, questions, and focus items.
- Modify `app-next/src/app/interview/page.tsx`: make it a server data wrapper that passes `initialData` and `loadError`.
- Create `app-next/src/app/review/ReviewEditor.tsx`: client editor for review records, questions, and improvement plan items.
- Modify `app-next/src/app/review/page.tsx`: make it a server data wrapper that passes `initialData` and `loadError`.
- Modify `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and `progress.md` after implementation and verification.

---

### Task 1: RED Verification For Workbench Write Routes

**Files:**
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes future `PUT(request: Request): Promise<Response>` exports from:
  - `app-next/src/app/api/workbench/analysis/route.ts`
  - `app-next/src/app/api/workbench/interview/route.ts`
  - `app-next/src/app/api/workbench/review/route.ts`
- Produces failing verification that proves Workbench write routes are missing.

- [ ] **Step 1: Add a Workbench request helper**

Place this next to `resumeJsonRequest`:

```ts
function workbenchJsonRequest(path: string, body: unknown): Request {
  return new Request(`http://local.test${path}`, {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}
```

- [ ] **Step 2: Import the future write routes**

Replace the existing Workbench import:

```ts
const workbench = await import("../src/app/api/workbench/route");
```

with:

```ts
const workbench = await import("../src/app/api/workbench/route");
const analysisWrite = (await import("../src/app/api/workbench/analysis/route")) as {
  PUT?: (request: Request) => Promise<Response>;
};
const interviewWrite = (await import("../src/app/api/workbench/interview/route")) as {
  PUT?: (request: Request) => Promise<Response>;
};
const reviewWrite = (await import("../src/app/api/workbench/review/route")) as {
  PUT?: (request: Request) => Promise<Response>;
};
```

- [ ] **Step 3: Add Analysis write assertions**

After the existing seeded Workbench assertions and before Resume `PUT` assertions, add:

```ts
const updatedAnalysisPayload = {
  keywords: [
    { label: "Next.js", weight: "核心", score: 97 },
    { label: "Prisma", weight: "高", score: 89 },
  ],
  recommendations: [
    "把 Workbench 编辑流写进项目经历，强调从只读持久化到可编辑保存的闭环。",
    "补充 API 验证脚本和事务保存的实现细节。",
  ],
  citations: [
    {
      source: "项目经历 · AI 求职助手",
      quote: "为 Analysis / Interview / Review 增加编辑态和写入 API。",
      reason: "直接证明产品闭环能力",
    },
  ],
};

assert(typeof analysisWrite.PUT === "function", "PUT /api/workbench/analysis should be implemented");
const putAnalysisResponse = await analysisWrite.PUT(
  workbenchJsonRequest("/api/workbench/analysis", updatedAnalysisPayload),
);
assertEqual(putAnalysisResponse.status, 200, "PUT /api/workbench/analysis should return 200");
const putAnalysis = await readJson(putAnalysisResponse);
const putAnalysisKeywords = putAnalysis.keywords as JsonObject[];
const putAnalysisRecommendations = putAnalysis.recommendations as string[];
const putAnalysisCitations = putAnalysis.citations as JsonObject[];
assertEqual(putAnalysisKeywords.length, 2, "PUT analysis should replace keywords");
assertEqual(putAnalysisKeywords[0]?.label, "Next.js", "PUT analysis should preserve keyword order");
assertEqual(putAnalysisRecommendations.length, 2, "PUT analysis should replace recommendations");
assertEqual(putAnalysisCitations[0]?.source, "项目经历 · AI 求职助手", "PUT analysis should save citations");

const roundTripAnalysis = await readJson(await workbench.GET());
const savedAnalysis = roundTripAnalysis.analysis as JsonObject;
assertEqual(
  ((savedAnalysis.keywords as JsonObject[])[1]?.score),
  89,
  "GET /api/workbench should read saved analysis keyword score",
);
log("PUT /api/workbench/analysis replaces Analysis data");

const invalidAnalysis = await analysisWrite.PUT(
  workbenchJsonRequest("/api/workbench/analysis", {
    keywords: "not-an-array",
    recommendations: [],
    citations: [],
  }),
);
assertEqual(invalidAnalysis.status, 400, "invalid PUT /api/workbench/analysis should return 400");
assert(
  String((await readJson(invalidAnalysis)).error).includes("keywords 必须是数组"),
  "invalid analysis payload should mention keywords",
);
log("PUT /api/workbench/analysis rejects invalid payloads");
```

- [ ] **Step 4: Add Interview write assertions**

Immediately after the Analysis assertions, add:

```ts
const updatedInterviewPayload = {
  upcomingInterviews: [
    {
      role: "AI 产品工程实习生",
      company: "云端智能",
      time: "明天 10:00",
      round: "技术一面",
      focus: "围绕 RAG 证据链、Next.js API 和 SQLite 持久化追问。",
    },
  ],
  questions: [
    {
      topic: "RAG",
      question: "如何证明一条 AI 建议来自可追溯证据，而不是模型自由发挥？",
      level: "中高",
    },
    {
      topic: "Next.js",
      question: "为什么 Workbench 编辑流选择模块级 PUT 路由？",
      level: "中",
    },
  ],
  focusItems: ["复习事务保存", "准备 API 验证脚本讲解"],
};

assert(typeof interviewWrite.PUT === "function", "PUT /api/workbench/interview should be implemented");
const putInterviewResponse = await interviewWrite.PUT(
  workbenchJsonRequest("/api/workbench/interview", updatedInterviewPayload),
);
assertEqual(putInterviewResponse.status, 200, "PUT /api/workbench/interview should return 200");
const putInterview = await readJson(putInterviewResponse);
const putUpcoming = putInterview.upcomingInterviews as JsonObject[];
const putInterviewQuestions = putInterview.questions as JsonObject[];
const putFocusItems = putInterview.focusItems as string[];
assertEqual(putUpcoming.length, 1, "PUT interview should replace upcoming interviews");
assertEqual(putInterviewQuestions[0]?.topic, "RAG", "PUT interview should preserve question order");
assertEqual(putFocusItems[1], "准备 API 验证脚本讲解", "PUT interview should save focus items");

const roundTripInterview = await readJson(await workbench.GET());
const savedInterview = roundTripInterview.interview as JsonObject;
assertEqual(
  ((savedInterview.questions as JsonObject[])[1]?.level),
  "中",
  "GET /api/workbench should read saved interview question level",
);
log("PUT /api/workbench/interview replaces Interview data");

const invalidInterview = await interviewWrite.PUT(
  workbenchJsonRequest("/api/workbench/interview", {
    upcomingInterviews: [],
    questions: [{ topic: "", question: "缺少主题", level: "中" }],
    focusItems: [],
  }),
);
assertEqual(invalidInterview.status, 400, "invalid PUT /api/workbench/interview should return 400");
assert(
  String((await readJson(invalidInterview)).error).includes("questions[0].topic 不能为空"),
  "invalid interview payload should mention topic",
);
log("PUT /api/workbench/interview rejects invalid payloads");
```

- [ ] **Step 5: Add Review write assertions**

Immediately after the Interview assertions, add:

```ts
const updatedReviewPayload = {
  records: [
    {
      company: "云端智能",
      role: "AI 产品工程实习生",
      round: "技术一面",
      result: "待反馈",
      score: "A-",
      issue: "需要把事务保存和证据链解释得更短。",
    },
  ],
  questions: [
    {
      topic: "系统设计",
      question: "如果多个页面同时编辑 Workbench 数据，如何避免互相覆盖？",
    },
  ],
  improvementPlan: [
    {
      title: "压缩项目讲述",
      detail: "用 90 秒说明问题、方案、验证和结果。",
      status: "进行中",
    },
    {
      title: "补充失败兜底",
      detail: "准备 LLM 调用失败、JSON 校验失败和 RAG 无命中的回答。",
      status: "待做",
    },
  ],
};

assert(typeof reviewWrite.PUT === "function", "PUT /api/workbench/review should be implemented");
const putReviewResponse = await reviewWrite.PUT(
  workbenchJsonRequest("/api/workbench/review", updatedReviewPayload),
);
assertEqual(putReviewResponse.status, 200, "PUT /api/workbench/review should return 200");
const putReview = await readJson(putReviewResponse);
const putRecords = putReview.records as JsonObject[];
const putReviewQuestions = putReview.questions as JsonObject[];
const putImprovements = putReview.improvementPlan as JsonObject[];
assertEqual(putRecords[0]?.score, "A-", "PUT review should save records");
assertEqual(putReviewQuestions.length, 1, "PUT review should replace questions");
assertEqual(putImprovements[1]?.status, "待做", "PUT review should preserve improvement order");

const roundTripReview = await readJson(await workbench.GET());
const savedReview = roundTripReview.review as JsonObject;
assertEqual(
  ((savedReview.improvementPlan as JsonObject[])[0]?.title),
  "压缩项目讲述",
  "GET /api/workbench should read saved improvement plan",
);
log("PUT /api/workbench/review replaces Review data");

const invalidReview = await reviewWrite.PUT(
  workbenchJsonRequest("/api/workbench/review", {
    records: [],
    questions: [],
    improvementPlan: [{ title: "缺字段", detail: "缺少状态" }],
  }),
);
assertEqual(invalidReview.status, 400, "invalid PUT /api/workbench/review should return 400");
assert(
  String((await readJson(invalidReview)).error).includes("improvementPlan[0].status 必须是字符串"),
  "invalid review payload should mention status",
);
log("PUT /api/workbench/review rejects invalid payloads");
```

- [ ] **Step 6: Run the RED verification**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: FAIL before production code exists. The failure should mention missing route modules such as `../src/app/api/workbench/analysis/route`, or a missing `PUT` export after files are stubbed.

---

### Task 2: Workbench Validation, Transactional Saves, And API Routes

**Files:**
- Modify: `app-next/src/lib/workbench-data.ts`
- Create: `app-next/src/app/api/workbench/analysis/route.ts`
- Create: `app-next/src/app/api/workbench/interview/route.ts`
- Create: `app-next/src/app/api/workbench/review/route.ts`

**Interfaces:**
- Produces: `validateAnalysisInput(body: unknown): WorkbenchValidationResult<AnalysisData>`
- Produces: `validateInterviewInput(body: unknown): WorkbenchValidationResult<InterviewData>`
- Produces: `validateReviewInput(body: unknown): WorkbenchValidationResult<ReviewData>`
- Produces: `saveAnalysisData(input: AnalysisData): Promise<AnalysisData>`
- Produces: `saveInterviewData(input: InterviewData): Promise<InterviewData>`
- Produces: `saveReviewData(input: ReviewData): Promise<ReviewData>`
- Produces: three `PUT` route handlers returning saved module data.

- [ ] **Step 1: Add validation result and primitive readers**

In `app-next/src/lib/workbench-data.ts`, after the existing interfaces, add:

```ts
export interface WorkbenchValidationResult<T> {
  ok: boolean;
  errors: string[];
  data?: T;
}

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
```

- [ ] **Step 2: Add module validators**

Add these functions below the primitive readers:

```ts
export function validateAnalysisInput(body: unknown): WorkbenchValidationResult<AnalysisData> {
  if (!isRecord(body)) return { ok: false, errors: ["请求体必须是 JSON 对象"] };

  const errors: string[] = [];
  const keywords = readArray(body.keywords, "keywords", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`keywords[${index}] 必须是对象`);
      return [];
    }
    return [{
      label: readRequiredString(item.label, `keywords[${index}].label`, errors),
      weight: readRequiredString(item.weight, `keywords[${index}].weight`, errors),
      score: readScore(item.score, `keywords[${index}].score`, errors),
    }];
  });
  const recommendations = readStringList(body.recommendations, "recommendations", errors);
  const citations = readArray(body.citations, "citations", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`citations[${index}] 必须是对象`);
      return [];
    }
    return [{
      source: readRequiredString(item.source, `citations[${index}].source`, errors),
      quote: readRequiredString(item.quote, `citations[${index}].quote`, errors),
      reason: readRequiredString(item.reason, `citations[${index}].reason`, errors),
    }];
  });

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { keywords, recommendations, citations } };
}

export function validateInterviewInput(body: unknown): WorkbenchValidationResult<InterviewData> {
  if (!isRecord(body)) return { ok: false, errors: ["请求体必须是 JSON 对象"] };

  const errors: string[] = [];
  const upcomingInterviews = readArray(body.upcomingInterviews, "upcomingInterviews", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`upcomingInterviews[${index}] 必须是对象`);
      return [];
    }
    return [{
      role: readRequiredString(item.role, `upcomingInterviews[${index}].role`, errors),
      company: readRequiredString(item.company, `upcomingInterviews[${index}].company`, errors),
      time: readRequiredString(item.time, `upcomingInterviews[${index}].time`, errors),
      round: readRequiredString(item.round, `upcomingInterviews[${index}].round`, errors),
      focus: readRequiredString(item.focus, `upcomingInterviews[${index}].focus`, errors),
    }];
  });
  const questions = readArray(body.questions, "questions", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`questions[${index}] 必须是对象`);
      return [];
    }
    return [{
      topic: readRequiredString(item.topic, `questions[${index}].topic`, errors),
      question: readRequiredString(item.question, `questions[${index}].question`, errors),
      level: readRequiredString(item.level, `questions[${index}].level`, errors),
    }];
  });
  const focusItems = readStringList(body.focusItems, "focusItems", errors);

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { upcomingInterviews, questions, focusItems } };
}

export function validateReviewInput(body: unknown): WorkbenchValidationResult<ReviewData> {
  if (!isRecord(body)) return { ok: false, errors: ["请求体必须是 JSON 对象"] };

  const errors: string[] = [];
  const records = readArray(body.records, "records", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`records[${index}] 必须是对象`);
      return [];
    }
    return [{
      company: readRequiredString(item.company, `records[${index}].company`, errors),
      role: readRequiredString(item.role, `records[${index}].role`, errors),
      round: readRequiredString(item.round, `records[${index}].round`, errors),
      result: readRequiredString(item.result, `records[${index}].result`, errors),
      score: readRequiredString(item.score, `records[${index}].score`, errors),
      issue: readRequiredString(item.issue, `records[${index}].issue`, errors),
    }];
  });
  const questions = readArray(body.questions, "questions", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`questions[${index}] 必须是对象`);
      return [];
    }
    return [{
      topic: readRequiredString(item.topic, `questions[${index}].topic`, errors),
      question: readRequiredString(item.question, `questions[${index}].question`, errors),
    }];
  });
  const improvementPlan = readArray(body.improvementPlan, "improvementPlan", errors).flatMap((item, index) => {
    if (!isRecord(item)) {
      errors.push(`improvementPlan[${index}] 必须是对象`);
      return [];
    }
    return [{
      title: readRequiredString(item.title, `improvementPlan[${index}].title`, errors),
      detail: readRequiredString(item.detail, `improvementPlan[${index}].detail`, errors),
      status: readRequiredString(item.status, `improvementPlan[${index}].status`, errors),
    }];
  });

  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, errors: [], data: { records, questions, improvementPlan } };
}
```

- [ ] **Step 3: Add transactional save helpers**

Add these below `getWorkbenchData()`:

```ts
export async function saveAnalysisData(input: AnalysisData): Promise<AnalysisData> {
  await prisma.$transaction(async (tx) => {
    await tx.analysisCitation.deleteMany();
    await tx.analysisRecommendation.deleteMany();
    await tx.analysisKeyword.deleteMany();

    if (input.keywords.length > 0) {
      await tx.analysisKeyword.createMany({
        data: input.keywords.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
    if (input.recommendations.length > 0) {
      await tx.analysisRecommendation.createMany({
        data: input.recommendations.map((text, index) => ({ text, sortOrder: index })),
      });
    }
    if (input.citations.length > 0) {
      await tx.analysisCitation.createMany({
        data: input.citations.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
  });

  return getAnalysisData();
}

export async function saveInterviewData(input: InterviewData): Promise<InterviewData> {
  await prisma.$transaction(async (tx) => {
    await tx.interviewFocusItem.deleteMany();
    await tx.interviewQuestion.deleteMany();
    await tx.upcomingInterview.deleteMany();

    if (input.upcomingInterviews.length > 0) {
      await tx.upcomingInterview.createMany({
        data: input.upcomingInterviews.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
    if (input.questions.length > 0) {
      await tx.interviewQuestion.createMany({
        data: input.questions.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
    if (input.focusItems.length > 0) {
      await tx.interviewFocusItem.createMany({
        data: input.focusItems.map((text, index) => ({ text, sortOrder: index })),
      });
    }
  });

  return getInterviewData();
}

export async function saveReviewData(input: ReviewData): Promise<ReviewData> {
  await prisma.$transaction(async (tx) => {
    await tx.improvementItem.deleteMany();
    await tx.reviewQuestion.deleteMany();
    await tx.reviewRecord.deleteMany();

    if (input.records.length > 0) {
      await tx.reviewRecord.createMany({
        data: input.records.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
    if (input.questions.length > 0) {
      await tx.reviewQuestion.createMany({
        data: input.questions.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
    if (input.improvementPlan.length > 0) {
      await tx.improvementItem.createMany({
        data: input.improvementPlan.map((item, index) => ({ ...item, sortOrder: index })),
      });
    }
  });

  return getReviewData();
}
```

- [ ] **Step 4: Create Analysis write route**

Create `app-next/src/app/api/workbench/analysis/route.ts`:

```ts
import { NextResponse } from "next/server";
import { saveAnalysisData, validateAnalysisInput } from "@/lib/workbench-data";

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateAnalysisInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveAnalysisData(result.data));
  } catch {
    return NextResponse.json({ error: "AI 分析数据保存失败" }, { status: 500 });
  }
}
```

- [ ] **Step 5: Create Interview write route**

Create `app-next/src/app/api/workbench/interview/route.ts`:

```ts
import { NextResponse } from "next/server";
import { saveInterviewData, validateInterviewInput } from "@/lib/workbench-data";

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateInterviewInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveInterviewData(result.data));
  } catch {
    return NextResponse.json({ error: "面试准备数据保存失败" }, { status: 500 });
  }
}
```

- [ ] **Step 6: Create Review write route**

Create `app-next/src/app/api/workbench/review/route.ts`:

```ts
import { NextResponse } from "next/server";
import { saveReviewData, validateReviewInput } from "@/lib/workbench-data";

export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateReviewInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveReviewData(result.data));
  } catch {
    return NextResponse.json({ error: "复盘数据保存失败" }, { status: 500 });
  }
}
```

- [ ] **Step 7: Run API verification**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: PASS for existing Job/Resume/Workbench read checks plus the new Workbench write checks.

---

### Task 3: Analysis Page Editor

**Files:**
- Create: `app-next/src/app/analysis/AnalysisEditor.tsx`
- Modify: `app-next/src/app/analysis/page.tsx`

**Interfaces:**
- Consumes: `AnalysisData` from `@/lib/workbench-data`.
- Consumes: `PUT /api/workbench/analysis`.
- Produces: page-level editing for keywords, recommendations, and citations.

- [ ] **Step 1: Convert the server page into a wrapper**

Replace `app-next/src/app/analysis/page.tsx` with:

```tsx
import type { AnalysisData } from "@/lib/workbench-data";
import { getAnalysisData } from "@/lib/workbench-data";
import { AnalysisEditor } from "./AnalysisEditor";

export const dynamic = "force-dynamic";

const emptyAnalysis: AnalysisData = {
  keywords: [],
  recommendations: [],
  citations: [],
};

export default async function AnalysisPage() {
  let initialData = emptyAnalysis;
  let loadError: string | null = null;

  try {
    initialData = await getAnalysisData();
  } catch {
    loadError = "AI 分析数据读取失败";
  }

  return <AnalysisEditor initialData={initialData} loadError={loadError} />;
}
```

- [ ] **Step 2: Create the client editor shell**

Create `app-next/src/app/analysis/AnalysisEditor.tsx` and move the existing Analysis JSX into this client component. Start the file with:

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScoreRing } from "@/components/app/ScoreRing";
import { EvidenceMap } from "@/components/app/EvidenceMap";
import type { AnalysisCitation, AnalysisKeyword } from "@/types";
import type { AnalysisData } from "@/lib/workbench-data";
import { cn } from "@/lib/utils";
```

Use these draft types and helpers:

```tsx
interface EditableKeyword extends AnalysisKeyword {
  key: string;
  scoreText: string;
}

interface EditableTextItem {
  key: string;
  text: string;
}

interface EditableCitation extends AnalysisCitation {
  key: string;
}

interface AnalysisDraft {
  keywords: EditableKeyword[];
  recommendations: EditableTextItem[];
  citations: EditableCitation[];
}

interface AnalysisEditorProps {
  initialData: AnalysisData;
  loadError: string | null;
}

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function createDraft(data: AnalysisData): AnalysisDraft {
  return {
    keywords: data.keywords.map((item, index) => ({
      ...item,
      key: `keyword-${index}`,
      scoreText: String(item.score),
    })),
    recommendations: data.recommendations.map((text, index) => ({
      key: `recommendation-${index}`,
      text,
    })),
    citations: data.citations.map((item, index) => ({
      ...item,
      key: `citation-${index}`,
    })),
  };
}

function draftToPayload(draft: AnalysisDraft): AnalysisData {
  return {
    keywords: draft.keywords.map(({ key: _key, scoreText, ...item }) => ({
      ...item,
      score: Number.parseInt(scoreText, 10),
    })),
    recommendations: draft.recommendations.map((item) => item.text),
    citations: draft.citations.map(({ key: _key, ...item }) => item),
  };
}
```

- [ ] **Step 3: Add edit state and save behavior**

Inside `AnalysisEditor`, mirror the `ResumeEditor` state shape:

```tsx
const router = useRouter();
const keyCounter = useRef(0);
const [displayData, setDisplayData] = useState<AnalysisData>(initialData);
const [draft, setDraft] = useState<AnalysisDraft>(() => createDraft(initialData));
const [editing, setEditing] = useState(false);
const [submitting, setSubmitting] = useState(false);
const [saveError, setSaveError] = useState<string | null>(null);

useEffect(() => {
  setDisplayData(initialData);
  if (!editing) setDraft(createDraft(initialData));
}, [initialData]);

function nextKey(prefix: string): string {
  keyCounter.current += 1;
  return `${prefix}-new-${keyCounter.current}`;
}

function startEditing() {
  setSaveError(null);
  setDraft(createDraft(displayData));
  setEditing(true);
}

function cancelEditing() {
  setSaveError(null);
  setDraft(createDraft(displayData));
  setEditing(false);
}

async function saveDraft() {
  setSaveError(null);
  setSubmitting(true);
  try {
    const response = await fetch("/api/workbench/analysis", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(draftToPayload(draft)),
    });
    const payload = (await response.json().catch(() => null)) as
      | (AnalysisData & { error?: string })
      | null;
    if (!response.ok) throw new Error(payload?.error ?? "保存失败");
    const saved = payload as AnalysisData;
    setDisplayData(saved);
    setDraft(createDraft(saved));
    setEditing(false);
    router.refresh();
  } catch (error) {
    setSaveError(error instanceof Error ? error.message : "保存失败");
  } finally {
    setSubmitting(false);
  }
}
```

- [ ] **Step 4: Add row add/update/remove controls**

Add focused handlers for each list:

```tsx
function addKeyword() {
  setDraft((current) => ({
    ...current,
    keywords: [...current.keywords, { key: nextKey("keyword"), label: "", weight: "", score: 0, scoreText: "0" }],
  }));
}

function removeKeyword(index: number) {
  setDraft((current) => ({
    ...current,
    keywords: current.keywords.filter((_, itemIndex) => itemIndex !== index),
  }));
}

function addRecommendation() {
  setDraft((current) => ({
    ...current,
    recommendations: [...current.recommendations, { key: nextKey("recommendation"), text: "" }],
  }));
}

function addCitation() {
  setDraft((current) => ({
    ...current,
    citations: [...current.citations, { key: nextKey("citation"), source: "", quote: "", reason: "" }],
  }));
}
```

Use `setDraft` with `map` for field updates, following the `ResumeEditor` pattern.

- [ ] **Step 5: Render read and edit modes**

Keep the existing Analysis cards and visual structure. Add the edit controls to the report header:

```tsx
{editing ? (
  <>
    <Button type="button" variant="secondary" onClick={cancelEditing} disabled={submitting}>
      <X className="h-4 w-4" />
      取消
    </Button>
    <Button type="button" variant="primary" onClick={saveDraft} disabled={submitting} className={cn(submitting && "opacity-70")}>
      <Save className="h-4 w-4" />
      {submitting ? "保存中..." : "保存"}
    </Button>
  </>
) : (
  <Button type="button" variant="secondary" onClick={startEditing}>
    <Pencil className="h-4 w-4" />
    编辑
  </Button>
)}
```

When `editing` is true, render `Input` and `textarea` controls for every field, plus icon-only delete buttons with `Trash2`. When `editing` is false, render the existing keyword progress, recommendation cards, and citation cards from `displayData`.

- [ ] **Step 6: Run build**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/analysis` remains dynamic.

---

### Task 4: Interview Page Editor

**Files:**
- Create: `app-next/src/app/interview/InterviewEditor.tsx`
- Modify: `app-next/src/app/interview/page.tsx`

**Interfaces:**
- Consumes: `InterviewData` from `@/lib/workbench-data`.
- Consumes: `PUT /api/workbench/interview`.
- Produces: page-level editing for upcoming interviews, interview questions, and focus items.

- [ ] **Step 1: Convert the server page into a wrapper**

Replace `app-next/src/app/interview/page.tsx` with:

```tsx
import type { InterviewData } from "@/lib/workbench-data";
import { getInterviewData } from "@/lib/workbench-data";
import { InterviewEditor } from "./InterviewEditor";

export const dynamic = "force-dynamic";

const emptyInterview: InterviewData = {
  upcomingInterviews: [],
  questions: [],
  focusItems: [],
};

export default async function InterviewPage() {
  let initialData = emptyInterview;
  let loadError: string | null = null;

  try {
    initialData = await getInterviewData();
  } catch {
    loadError = "面试准备数据读取失败";
  }

  return <InterviewEditor initialData={initialData} loadError={loadError} />;
}
```

- [ ] **Step 2: Create the client editor**

Create `app-next/src/app/interview/InterviewEditor.tsx` with the same state pattern as `AnalysisEditor`, but with:

```tsx
interface EditableUpcomingInterview extends UpcomingInterview {
  key: string;
}

interface EditableInterviewQuestion extends InterviewQuestion {
  key: string;
}

interface EditableFocusItem {
  key: string;
  text: string;
}

interface InterviewDraft {
  upcomingInterviews: EditableUpcomingInterview[];
  questions: EditableInterviewQuestion[];
  focusItems: EditableFocusItem[];
}

function createDraft(data: InterviewData): InterviewDraft {
  return {
    upcomingInterviews: data.upcomingInterviews.map((item, index) => ({ ...item, key: `upcoming-${index}` })),
    questions: data.questions.map((item, index) => ({ ...item, key: `question-${index}` })),
    focusItems: data.focusItems.map((text, index) => ({ key: `focus-${index}`, text })),
  };
}

function draftToPayload(draft: InterviewDraft): InterviewData {
  return {
    upcomingInterviews: draft.upcomingInterviews.map(({ key: _key, ...item }) => item),
    questions: draft.questions.map(({ key: _key, ...item }) => item),
    focusItems: draft.focusItems.map((item) => item.text),
  };
}
```

- [ ] **Step 3: Save to the Interview write route**

Use this save call inside `saveDraft()`:

```tsx
const response = await fetch("/api/workbench/interview", {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(draftToPayload(draft)),
});
```

The success path must set `displayData`, rebuild the draft, set `editing` to false, and call `router.refresh()`.

- [ ] **Step 4: Render editable sections**

Keep the existing three sections:

- `即将面试`: fields `role`, `company`, `time`, `round`, `focus`
- `AI 面试题`: fields `topic`, `question`, `level`
- `复习重点`: one text field per focus item

Each section must have an add button in edit mode and a `Trash2` icon delete button per row. Non-edit mode must keep the current visual card layout.

- [ ] **Step 5: Run build**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/interview` remains dynamic.

---

### Task 5: Review Page Editor

**Files:**
- Create: `app-next/src/app/review/ReviewEditor.tsx`
- Modify: `app-next/src/app/review/page.tsx`

**Interfaces:**
- Consumes: `ReviewData` from `@/lib/workbench-data`.
- Consumes: `PUT /api/workbench/review`.
- Produces: page-level editing for review records, review questions, and improvement plan items.

- [ ] **Step 1: Convert the server page into a wrapper**

Replace `app-next/src/app/review/page.tsx` with:

```tsx
import type { ReviewData } from "@/lib/workbench-data";
import { getReviewData } from "@/lib/workbench-data";
import { ReviewEditor } from "./ReviewEditor";

export const dynamic = "force-dynamic";

const emptyReview: ReviewData = {
  records: [],
  questions: [],
  improvementPlan: [],
};

export default async function ReviewPage() {
  let initialData = emptyReview;
  let loadError: string | null = null;

  try {
    initialData = await getReviewData();
  } catch {
    loadError = "复盘数据读取失败";
  }

  return <ReviewEditor initialData={initialData} loadError={loadError} />;
}
```

- [ ] **Step 2: Create the client editor**

Create `app-next/src/app/review/ReviewEditor.tsx` with the same state pattern as the other editors, but with:

```tsx
interface EditableReviewRecord extends ReviewRecord {
  key: string;
}

interface EditableReviewQuestion extends ReviewQuestion {
  key: string;
}

interface EditableImprovementItem extends ImprovementItem {
  key: string;
}

interface ReviewDraft {
  records: EditableReviewRecord[];
  questions: EditableReviewQuestion[];
  improvementPlan: EditableImprovementItem[];
}

function createDraft(data: ReviewData): ReviewDraft {
  return {
    records: data.records.map((item, index) => ({ ...item, key: `record-${index}` })),
    questions: data.questions.map((item, index) => ({ ...item, key: `question-${index}` })),
    improvementPlan: data.improvementPlan.map((item, index) => ({ ...item, key: `improvement-${index}` })),
  };
}

function draftToPayload(draft: ReviewDraft): ReviewData {
  return {
    records: draft.records.map(({ key: _key, ...item }) => item),
    questions: draft.questions.map(({ key: _key, ...item }) => item),
    improvementPlan: draft.improvementPlan.map(({ key: _key, ...item }) => item),
  };
}
```

- [ ] **Step 3: Save to the Review write route**

Use this save call inside `saveDraft()`:

```tsx
const response = await fetch("/api/workbench/review", {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(draftToPayload(draft)),
});
```

The success path must set `displayData`, rebuild the draft, set `editing` to false, and call `router.refresh()`.

- [ ] **Step 4: Render editable sections**

Keep the existing layout:

- `面试记录`: table fields `company`, `role`, `round`, `result`, `score`, `issue`
- `问题回顾`: fields `topic`, `question`
- `改进计划`: fields `title`, `detail`, `status`

Use `Input` for short fields and the same `textareaClass` from the Resume editor pattern for longer `issue`, `question`, and `detail` fields. Non-edit mode must keep the current table and card layout.

- [ ] **Step 5: Run build**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/review` remains dynamic.

---

### Task 6: Documentation, Planning Files, And Final Verification

**Files:**
- Modify: `README.md`
- Modify: `PROJECT_PLAN.md`
- Modify: `task_plan.md`
- Modify: `progress.md`

**Interfaces:**
- Consumes: passing API verification and production build.
- Produces: synchronized project state docs.

- [ ] **Step 1: Update README**

Update the current status and next step sections to say:

```markdown
- Workbench：`Analysis / Interview / Review` 已完成可编辑持久化基线，`GET /api/workbench` 聚合读取三页数据，`PUT /api/workbench/analysis`、`PUT /api/workbench/interview`、`PUT /api/workbench/review` 分模块保存页面数据。
```

The next step should move to upload/parsing and real AI/RAG after Workbench editing is complete.

- [ ] **Step 2: Update PROJECT_PLAN**

In `PROJECT_PLAN.md`, change Workbench data status from read-only persistence to editable persistence. In the stage route table, mark P0 as complete and keep upload parsing as the next P1.

- [ ] **Step 3: Update task_plan**

In `task_plan.md`, move this remaining item to completed work:

```markdown
- [x] Add write/edit flows for `Analysis / Interview / Review`.
```

Leave upload parsing, LLM/RAG, auth, and multi-user isolation as remaining work.

- [ ] **Step 4: Update progress**

Append a dated entry that records:

- RED verification added for Workbench write routes.
- Validation and transactional save helpers added.
- Three module-specific `PUT` routes added.
- `/analysis`, `/interview`, and `/review` split into server wrappers and client editors.
- Final `npm run verify:api` and `npm run build` results.

- [ ] **Step 5: Run final verification**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

Expected: both commands pass. The API verification must include Job, Resume, Workbench read, and Workbench write assertions.

- [ ] **Step 6: Commit implementation**

Run:

```powershell
git status --short
git add app-next/scripts/verify-api.ts app-next/src/lib/workbench-data.ts app-next/src/app/api/workbench/analysis/route.ts app-next/src/app/api/workbench/interview/route.ts app-next/src/app/api/workbench/review/route.ts app-next/src/app/analysis/page.tsx app-next/src/app/analysis/AnalysisEditor.tsx app-next/src/app/interview/page.tsx app-next/src/app/interview/InterviewEditor.tsx app-next/src/app/review/page.tsx app-next/src/app/review/ReviewEditor.tsx README.md PROJECT_PLAN.md task_plan.md progress.md
git commit -m "feat: add workbench editing flows"
```

Expected: commit succeeds with only files from this plan staged.

---

## Self-Review

- Spec coverage: This plan covers the P0 requirement from `PROJECT_PLAN.md`: write APIs, form editing states, validation, API integration checks, and docs. It intentionally excludes upload parsing, LLM/RAG, auth, multi-user ownership, and redesign.
- File boundaries: server pages only load data; client editor files own draft state and UI interactions; `workbench-data.ts` owns validation and persistence; route files only parse requests and return JSON.
- Verification path: Task 1 creates RED API checks; Task 2 makes them pass; Tasks 3-5 run build after each page editor; Task 6 runs final API verification and build.
