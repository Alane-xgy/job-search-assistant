# Workbench Persistence Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist the `Analysis`, `Interview`, and `Review` page data in SQLite, expose it through `GET /api/workbench`, and render the three pages from the database.

**Architecture:** Follow the existing `Job` and `Resume` persistence pattern. Add Prisma tables plus migration SQL, seed them from the current mock arrays, read them through `src/lib/workbench-data.ts`, expose the aggregate API route, and update the three server pages to use the shared helpers.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6, SQLite, Tailwind, existing `npm run verify:api` script.

## Global Constraints

- `app-next/` is the active product app.
- Do not add runtime dependencies.
- Keep this slice read-only: no editing flows, upload parsing, real LLM/RAG, auth, or redesign.
- Use `sortOrder`, then `createdAt`, for every persisted list.
- `npm run verify:api` must use a temporary SQLite database and must not mutate `app-next/prisma/dev.db`.
- Follow test-first implementation: write failing verification before production code.

---

## File Structure

- Modify `app-next/scripts/verify-api.ts`: first failing Workbench API verification, then final green assertions.
- Modify `app-next/prisma/schema.prisma`: add nine read models for Analysis, Interview, and Review lists.
- Create `app-next/prisma/migrations/20260706010000_add_workbench_persistence/migration.sql`: create the nine SQLite tables.
- Modify `app-next/prisma/seed-data.ts`: add `seedWorkbenchData(prisma)` and call it from `seedAll(prisma)`.
- Modify `app-next/prisma/seed.ts`: include Workbench row counts in local seed output.
- Create `app-next/src/lib/workbench-data.ts`: typed database reads and aggregation helpers.
- Create `app-next/src/app/api/workbench/route.ts`: `GET /api/workbench`.
- Modify `app-next/src/app/analysis/page.tsx`: server-read Analysis data.
- Modify `app-next/src/app/interview/page.tsx`: server-read Interview data.
- Modify `app-next/src/app/review/page.tsx`: server-read Review data.
- Modify `task_plan.md`, `progress.md`, `PROJECT_PLAN.md`, and `README.md`: document the completed persistence slice after verification passes.

---

### Task 1: RED Verification For Workbench API

**Files:**
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes: future `app-next/src/app/api/workbench/route.ts` with `GET(): Promise<Response>`.
- Consumes: future `seedWorkbenchData(prisma)` from `app-next/prisma/seed-data.ts`.
- Produces: failing verification that proves Workbench persistence is absent.

- [ ] **Step 1: Add the failing Workbench API assertions**

In `app-next/scripts/verify-api.ts`, after importing the Resume route, add:

```ts
    const workbench = await import("../src/app/api/workbench/route");
```

After the fresh Resume assertions, add:

```ts
    const emptyWorkbenchResponse = await workbench.GET();
    assertEqual(emptyWorkbenchResponse.status, 200, "GET /api/workbench should return 200");
    const emptyWorkbench = await readJson(emptyWorkbenchResponse);
    const emptyAnalysis = emptyWorkbench.analysis as JsonObject;
    const emptyInterview = emptyWorkbench.interview as JsonObject;
    const emptyReview = emptyWorkbench.review as JsonObject;
    assertEqual(
      (emptyAnalysis.keywords as unknown[]).length,
      0,
      "fresh analysis keywords list should be empty",
    );
    assertEqual(
      (emptyAnalysis.recommendations as unknown[]).length,
      0,
      "fresh analysis recommendations list should be empty",
    );
    assertEqual(
      (emptyAnalysis.citations as unknown[]).length,
      0,
      "fresh analysis citations list should be empty",
    );
    assertEqual(
      (emptyInterview.upcomingInterviews as unknown[]).length,
      0,
      "fresh upcomingInterviews list should be empty",
    );
    assertEqual(
      (emptyInterview.questions as unknown[]).length,
      0,
      "fresh interview questions list should be empty",
    );
    assertEqual(
      (emptyInterview.focusItems as unknown[]).length,
      0,
      "fresh interview focusItems list should be empty",
    );
    assertEqual(
      (emptyReview.records as unknown[]).length,
      0,
      "fresh review records list should be empty",
    );
    assertEqual(
      (emptyReview.questions as unknown[]).length,
      0,
      "fresh review questions list should be empty",
    );
    assertEqual(
      (emptyReview.improvementPlan as unknown[]).length,
      0,
      "fresh improvementPlan list should be empty",
    );
    log("GET /api/workbench returns empty arrays on a fresh database");
```

After the seeded Resume assertions, add:

```ts
    const { seedWorkbenchData } = await import("../prisma/seed-data");
    await seedWorkbenchData(prisma);

    const seededWorkbenchResponse = await workbench.GET();
    assertEqual(seededWorkbenchResponse.status, 200, "seeded GET /api/workbench should return 200");
    const seededWorkbench = await readJson(seededWorkbenchResponse);
    const seededAnalysis = seededWorkbench.analysis as JsonObject;
    const seededInterview = seededWorkbench.interview as JsonObject;
    const seededReview = seededWorkbench.review as JsonObject;
    const seededKeywords = seededAnalysis.keywords as JsonObject[];
    const seededRecommendations = seededAnalysis.recommendations as string[];
    const seededCitations = seededAnalysis.citations as JsonObject[];
    const seededUpcoming = seededInterview.upcomingInterviews as JsonObject[];
    const seededQuestions = seededInterview.questions as JsonObject[];
    const seededFocusItems = seededInterview.focusItems as string[];
    const seededRecords = seededReview.records as JsonObject[];
    const seededReviewQuestions = seededReview.questions as JsonObject[];
    const seededImprovements = seededReview.improvementPlan as JsonObject[];

    assertEqual(seededKeywords.length, 4, "seeded analysis keyword count should match mock data");
    assertEqual(seededKeywords[0]?.score, 94, "first seeded analysis keyword should preserve order");
    assertEqual(
      seededRecommendations.length,
      3,
      "seeded analysis recommendation count should match mock data",
    );
    assertEqual(seededCitations.length, 3, "seeded analysis citation count should match mock data");
    assertEqual(seededUpcoming.length, 2, "seeded upcoming interview count should match mock data");
    assertEqual(seededQuestions.length, 4, "seeded interview question count should match mock data");
    assertEqual(seededQuestions[0]?.topic, "RAG", "first seeded interview question should preserve order");
    assertEqual(seededFocusItems.length, 5, "seeded interview focus count should match mock data");
    assertEqual(seededRecords.length, 3, "seeded review record count should match mock data");
    assertEqual(seededRecords[0]?.score, "B+", "first seeded review record should preserve order");
    assertEqual(seededReviewQuestions.length, 3, "seeded review question count should match mock data");
    assertEqual(seededImprovements.length, 3, "seeded improvement item count should match mock data");
    log("GET /api/workbench returns seeded Workbench data");
```

- [ ] **Step 2: Run verification to watch it fail**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: FAIL because `../src/app/api/workbench/route` does not exist. That is the correct RED state.

---

### Task 2: Workbench Schema, Migration, Seed, And API

**Files:**
- Modify: `app-next/prisma/schema.prisma`
- Create: `app-next/prisma/migrations/20260706010000_add_workbench_persistence/migration.sql`
- Modify: `app-next/prisma/seed-data.ts`
- Modify: `app-next/prisma/seed.ts`
- Create: `app-next/src/lib/workbench-data.ts`
- Create: `app-next/src/app/api/workbench/route.ts`

**Interfaces:**
- Produces: `seedWorkbenchData(prisma: SeedPrisma): Promise<void>`.
- Produces: `getAnalysisData(): Promise<AnalysisData>`.
- Produces: `getInterviewData(): Promise<InterviewData>`.
- Produces: `getReviewData(): Promise<ReviewData>`.
- Produces: `getWorkbenchData(): Promise<WorkbenchData>`.
- Produces: `GET /api/workbench` returning `{ analysis, interview, review }`.

- [ ] **Step 1: Add Prisma models**

Append these models to `app-next/prisma/schema.prisma`:

```prisma
model AnalysisKeyword {
  id        String   @id @default(cuid())
  label     String
  weight    String
  score     Int
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model AnalysisRecommendation {
  id        String   @id @default(cuid())
  text      String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model AnalysisCitation {
  id        String   @id @default(cuid())
  source    String
  quote     String
  reason    String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model UpcomingInterview {
  id        String   @id @default(cuid())
  role      String
  company   String
  time      String
  round     String
  focus     String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model InterviewQuestion {
  id        String   @id @default(cuid())
  topic     String
  question  String
  level     String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model InterviewFocusItem {
  id        String   @id @default(cuid())
  text      String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ReviewRecord {
  id        String   @id @default(cuid())
  company   String
  role      String
  round     String
  result    String
  score     String
  issue     String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ReviewQuestion {
  id        String   @id @default(cuid())
  topic     String
  question  String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ImprovementItem {
  id        String   @id @default(cuid())
  title     String
  detail    String
  status    String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- [ ] **Step 2: Add migration SQL**

Create `app-next/prisma/migrations/20260706010000_add_workbench_persistence/migration.sql`:

```sql
-- CreateTable
CREATE TABLE "AnalysisKeyword" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "weight" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AnalysisRecommendation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "text" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "AnalysisCitation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "source" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UpcomingInterview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "round" TEXT NOT NULL,
    "focus" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InterviewQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "topic" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InterviewFocusItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "text" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ReviewRecord" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "company" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "round" TEXT NOT NULL,
    "result" TEXT NOT NULL,
    "score" TEXT NOT NULL,
    "issue" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ReviewQuestion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "topic" TEXT NOT NULL,
    "question" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ImprovementItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
```

- [ ] **Step 3: Add seed data support**

In `app-next/prisma/seed-data.ts`, import the Workbench mock arrays:

```ts
  analysisCitations,
  analysisKeywords,
  analysisRecommendations,
  improvementPlan,
  interviewFocus,
  interviewQuestions,
  reviewQuestions,
  reviewRecords,
  upcomingInterviews,
```

Expand `SeedPrisma` to include:

```ts
  | "analysisKeyword"
  | "analysisRecommendation"
  | "analysisCitation"
  | "upcomingInterview"
  | "interviewQuestion"
  | "interviewFocusItem"
  | "reviewRecord"
  | "reviewQuestion"
  | "improvementItem"
```

Add:

```ts
export async function seedWorkbenchData(prisma: SeedPrisma): Promise<void> {
  await prisma.improvementItem.deleteMany();
  await prisma.reviewQuestion.deleteMany();
  await prisma.reviewRecord.deleteMany();
  await prisma.interviewFocusItem.deleteMany();
  await prisma.interviewQuestion.deleteMany();
  await prisma.upcomingInterview.deleteMany();
  await prisma.analysisCitation.deleteMany();
  await prisma.analysisRecommendation.deleteMany();
  await prisma.analysisKeyword.deleteMany();

  for (const [index, item] of analysisKeywords.entries()) {
    await prisma.analysisKeyword.create({
      data: { label: item.label, weight: item.weight, score: item.score, sortOrder: index },
    });
  }

  for (const [index, text] of analysisRecommendations.entries()) {
    await prisma.analysisRecommendation.create({ data: { text, sortOrder: index } });
  }

  for (const [index, item] of analysisCitations.entries()) {
    await prisma.analysisCitation.create({
      data: { source: item.source, quote: item.quote, reason: item.reason, sortOrder: index },
    });
  }

  for (const [index, item] of upcomingInterviews.entries()) {
    await prisma.upcomingInterview.create({
      data: {
        role: item.role,
        company: item.company,
        time: item.time,
        round: item.round,
        focus: item.focus,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of interviewQuestions.entries()) {
    await prisma.interviewQuestion.create({
      data: { topic: item.topic, question: item.question, level: item.level, sortOrder: index },
    });
  }

  for (const [index, text] of interviewFocus.entries()) {
    await prisma.interviewFocusItem.create({ data: { text, sortOrder: index } });
  }

  for (const [index, item] of reviewRecords.entries()) {
    await prisma.reviewRecord.create({
      data: {
        company: item.company,
        role: item.role,
        round: item.round,
        result: item.result,
        score: item.score,
        issue: item.issue,
        sortOrder: index,
      },
    });
  }

  for (const [index, item] of reviewQuestions.entries()) {
    await prisma.reviewQuestion.create({
      data: { topic: item.topic, question: item.question, sortOrder: index },
    });
  }

  for (const [index, item] of improvementPlan.entries()) {
    await prisma.improvementItem.create({
      data: { title: item.title, detail: item.detail, status: item.status, sortOrder: index },
    });
  }
}
```

Update `seedAll`:

```ts
export async function seedAll(prisma: SeedPrisma): Promise<void> {
  await seedJobs(prisma);
  await seedResumeData(prisma);
  await seedWorkbenchData(prisma);
}
```

- [ ] **Step 4: Add data-access helper**

Create `app-next/src/lib/workbench-data.ts`:

```ts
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
```

- [ ] **Step 5: Add API route**

Create `app-next/src/app/api/workbench/route.ts`:

```ts
import { NextResponse } from "next/server";
import { getWorkbenchData } from "@/lib/workbench-data";

export async function GET() {
  try {
    return NextResponse.json(await getWorkbenchData());
  } catch {
    return NextResponse.json(
      { error: "Workbench data read failed" },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 6: Run verification to watch it pass**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: PASS for the new Workbench API assertions and the existing Job/Resume assertions.

---

### Task 3: Render Workbench Pages From Database

**Files:**
- Modify: `app-next/src/app/analysis/page.tsx`
- Modify: `app-next/src/app/interview/page.tsx`
- Modify: `app-next/src/app/review/page.tsx`

**Interfaces:**
- Consumes: `getAnalysisData()`, `getInterviewData()`, and `getReviewData()` from `@/lib/workbench-data`.
- Produces: dynamic server pages with database-backed displayed arrays.

- [ ] **Step 1: Update Analysis page**

Replace mock imports with:

```ts
import { getAnalysisData } from "@/lib/workbench-data";
```

Add:

```ts
export const dynamic = "force-dynamic";
```

Change the component to:

```ts
export default async function AnalysisPage() {
  let data;
  try {
    data = await getAnalysisData();
  } catch {
    return <Card className="p-[18px]">AI analysis data failed to load.</Card>;
  }

  const { keywords, recommendations, citations } = data;
```

Then render `keywords`, `recommendations`, and `citations` in place of the current mock arrays.

- [ ] **Step 2: Update Interview page**

Replace mock imports with:

```ts
import { getInterviewData } from "@/lib/workbench-data";
```

Add:

```ts
export const dynamic = "force-dynamic";
```

Change the component to load `upcomingInterviews`, `questions`, and `focusItems` from `getInterviewData()`.

- [ ] **Step 3: Update Review page**

Replace mock imports with:

```ts
import { getReviewData } from "@/lib/workbench-data";
```

Add:

```ts
export const dynamic = "force-dynamic";
```

Change the component to load `records`, `questions`, and `improvementPlan` from `getReviewData()`.

- [ ] **Step 4: Run build**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/analysis`, `/interview`, `/review`, and `/api/workbench` should be dynamic in the route output.

---

### Task 4: Documentation, Plan State, And Final Verification

**Files:**
- Modify: `README.md`
- Modify: `PROJECT_PLAN.md`
- Modify: `task_plan.md`
- Modify: `progress.md`

**Interfaces:**
- Consumes: passing `npm run verify:api` and `npm run build`.
- Produces: synchronized project state documents.

- [ ] **Step 1: Update docs**

Update the docs to say:

- `Analysis / Interview / Review` now have a read-only persistence baseline.
- `GET /api/workbench` reads persisted Workbench data.
- Remaining mainline work is editing flows for remaining domain models, upload/parsing, real LLM/RAG, auth, and multi-user isolation.

- [ ] **Step 2: Run final verification**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

Expected: both commands pass.

- [ ] **Step 3: Commit implementation**

Run:

```powershell
git status --short
git add app-next/prisma/schema.prisma app-next/prisma/migrations/20260706010000_add_workbench_persistence/migration.sql app-next/prisma/seed-data.ts app-next/prisma/seed.ts app-next/src/lib/workbench-data.ts app-next/src/app/api/workbench/route.ts app-next/src/app/analysis/page.tsx app-next/src/app/interview/page.tsx app-next/src/app/review/page.tsx app-next/scripts/verify-api.ts README.md PROJECT_PLAN.md task_plan.md progress.md
git commit -m "feat: persist workbench read data"
```

Expected: commit succeeds with only files from this plan staged.
