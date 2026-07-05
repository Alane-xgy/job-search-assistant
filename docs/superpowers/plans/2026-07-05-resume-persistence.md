# Resume Persistence Baseline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Resume page from static mock data to a verified database-backed read path.

**Architecture:** Extend the existing Next.js + Prisma + SQLite persistence pattern used by `Job`. Add Resume Prisma models, a shared Resume data helper, a read-only `GET /api/resume` route, deterministic seed data, and API verification against an isolated temporary SQLite database. Keep `/resume` as a server component and preserve the current visual layout.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6, SQLite, Node.js 24, tsx.

## Global Constraints

- Do not add resume upload, file parsing, PDF/DOCX extraction, or text chunking.
- Do not add editing forms or CRUD actions for Resume data.
- Do not call a real LLM, add RAG indexing, generate embeddings, or add AI-generated resume optimization.
- Do not add authentication, user ownership, or multi-user isolation.
- Do not persist Analysis, Interview, or Review data in this slice.
- Do not redesign the Resume page.
- Do not introduce new runtime dependencies.
- Keep serialization and JSON parsing centralized.
- Keep table ordering explicit through `sortOrder`.
- Keep seed logic deterministic and idempotent.
- `npm run verify:api` must use a temporary SQLite database and must not mutate `app-next/prisma/dev.db`.
- Required final verification from `app-next/`: `npm run verify:api` and `npm run build`.
- Commit messages must be Chinese.

---

## File Structure

- Modify `app-next/prisma/schema.prisma`: add `ResumeVersion`, `ProjectExperience`, and `SkillTag`.
- Create `app-next/prisma/migrations/20260705160000_add_resume_persistence/migration.sql`: create the three Resume tables.
- Create `app-next/src/lib/resume-data.ts`: convert Prisma rows to domain objects and expose `getResumeData()`.
- Create `app-next/src/app/api/resume/route.ts`: read-only Resume API route.
- Create `app-next/prisma/seed-data.ts`: deterministic seed helpers for Jobs and Resume data.
- Modify `app-next/prisma/seed.ts`: call seed helpers and report counts.
- Modify `app-next/scripts/verify-api.ts`: verify empty Resume data, seeded Resume data, tag JSON parsing, ordering, and existing Job behavior.
- Modify `app-next/src/app/resume/page.tsx`: read persisted Resume data through the shared helper.
- Modify `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and `progress.md`: reflect that the Resume read path is persisted.

---

### Task 1: Resume Schema And Empty API Read

**Files:**
- Modify: `app-next/prisma/schema.prisma`
- Create: `app-next/prisma/migrations/20260705160000_add_resume_persistence/migration.sql`
- Create: `app-next/src/lib/resume-data.ts`
- Create: `app-next/src/app/api/resume/route.ts`
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes:
  - `ResumeVersion` and `ProjectExperience` interfaces from `app-next/src/types.ts`
  - `prisma` singleton from `app-next/src/lib/prisma.ts`
  - existing migration application helper in `app-next/scripts/verify-api.ts`
- Produces:
  - `getResumeData(): Promise<ResumeData>`
  - `rowToResumeVersion(row: ResumeVersionRow): ResumeVersion`
  - `rowToProjectExperience(row: ProjectExperienceRow): ProjectExperience`
  - `GET /api/resume`

- [ ] **Step 1: Write the failing Resume API verification**

Modify `app-next/scripts/verify-api.ts`.

Add a type import near the top:

```ts
import type { PrismaClient } from "@prisma/client";
```

Replace the existing `PrismaHandle` type with:

```ts
type PrismaHandle = PrismaClient;
```

After these lines in `main()`:

```ts
const collection = await import("../src/app/api/jobs/route");
const item = await import("../src/app/api/jobs/[id]/route");
```

insert:

```ts
const resume = await import("../src/app/api/resume/route");
```

After the initial empty jobs-list assertion, insert:

```ts
const emptyResumeResponse = await resume.GET();
assertEqual(emptyResumeResponse.status, 200, "GET /api/resume should return 200");
const emptyResume = await readJson(emptyResumeResponse);
assertEqual(
  (emptyResume.resumeVersions as unknown[]).length,
  0,
  "fresh resumeVersions list should be empty",
);
assertEqual(
  (emptyResume.projectExperiences as unknown[]).length,
  0,
  "fresh projectExperiences list should be empty",
);
assertEqual(
  (emptyResume.skillTags as unknown[]).length,
  0,
  "fresh skillTags list should be empty",
);
log("GET /api/resume returns empty arrays on a fresh database");
```

- [ ] **Step 2: Run verification to confirm RED**

Run from `app-next/`:

```powershell
npm run verify:api
```

Expected: FAIL because `../src/app/api/resume/route` does not exist.

- [ ] **Step 3: Add Prisma schema models**

Append these models to `app-next/prisma/schema.prisma`:

```prisma
model ResumeVersion {
  id        String   @id @default(cuid())
  name      String
  target    String
  score     String
  updated   String
  status    String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ProjectExperience {
  id        String   @id @default(cuid())
  title     String
  detail    String
  tags      String   @default("[]")
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model SkillTag {
  id        String   @id @default(cuid())
  label     String
  sortOrder Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- [ ] **Step 4: Add migration SQL**

Create `app-next/prisma/migrations/20260705160000_add_resume_persistence/migration.sql` with:

```sql
-- CreateTable
CREATE TABLE "ResumeVersion" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "score" TEXT NOT NULL,
    "updated" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ProjectExperience" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "tags" TEXT NOT NULL DEFAULT '[]',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SkillTag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
```

- [ ] **Step 5: Regenerate Prisma Client**

Run from `app-next/`:

```powershell
npm run db:generate
```

Expected: PASS and Prisma Client is regenerated with `resumeVersion`, `projectExperience`, and `skillTag` delegates.

- [ ] **Step 6: Add the shared Resume data helper**

Create `app-next/src/lib/resume-data.ts`:

```ts
import type { ProjectExperience, ResumeVersion } from "@/types";
import { prisma } from "@/lib/prisma";

export interface ResumeData {
  resumeVersions: ResumeVersion[];
  projectExperiences: ProjectExperience[];
  skillTags: string[];
}

export interface ResumeVersionRow {
  name: string;
  target: string;
  score: string;
  updated: string;
  status: string;
  sortOrder: number;
}

export interface ProjectExperienceRow {
  title: string;
  detail: string;
  tags: string;
  sortOrder: number;
}

export interface SkillTagRow {
  label: string;
  sortOrder: number;
}

function parseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

export function rowToResumeVersion(row: ResumeVersionRow): ResumeVersion {
  return {
    name: row.name,
    target: row.target,
    score: row.score,
    updated: row.updated,
    status: row.status,
  };
}

export function rowToProjectExperience(row: ProjectExperienceRow): ProjectExperience {
  return {
    title: row.title,
    detail: row.detail,
    tags: parseStringArray(row.tags),
  };
}

export async function getResumeData(): Promise<ResumeData> {
  const [resumeRows, projectRows, skillRows] = await Promise.all([
    prisma.resumeVersion.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.projectExperience.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.skillTag.findMany({
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
  ]);

  return {
    resumeVersions: resumeRows.map((row) => rowToResumeVersion(row)),
    projectExperiences: projectRows.map((row) => rowToProjectExperience(row)),
    skillTags: skillRows.map((row) => row.label),
  };
}
```

- [ ] **Step 7: Add the Resume API route**

Create `app-next/src/app/api/resume/route.ts`:

```ts
import { NextResponse } from "next/server";
import { getResumeData } from "@/lib/resume-data";

// Read-only Resume data endpoint. Write flows belong in a later slice.
export async function GET() {
  try {
    return NextResponse.json(await getResumeData());
  } catch {
    return NextResponse.json(
      { error: "简历数据读取失败" },
      { status: 500 },
    );
  }
}
```

- [ ] **Step 8: Run verification to confirm GREEN for empty Resume API**

Run from `app-next/`:

```powershell
npm run verify:api
```

Expected: PASS through the new empty Resume assertions and existing Job API assertions.

- [ ] **Step 9: Commit Task 1**

Run from the repository root:

```powershell
git status --short
git add app-next/prisma/schema.prisma app-next/prisma/migrations/20260705160000_add_resume_persistence/migration.sql app-next/src/lib/resume-data.ts app-next/src/app/api/resume/route.ts app-next/scripts/verify-api.ts
git commit -m "feat: 增加简历只读接口"
```

Expected: commit succeeds with only Task 1 files staged.

---

### Task 2: Resume Seed Data And Populated API Verification

**Files:**
- Create: `app-next/prisma/seed-data.ts`
- Modify: `app-next/prisma/seed.ts`
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes:
  - `jobs`, `resumeVersions`, `projectExperiences`, and `skillTags` from `app-next/src/data/mock.ts`
  - Prisma Client delegates for `job`, `resumeVersion`, `projectExperience`, and `skillTag`
  - `GET /api/resume` from Task 1
- Produces:
  - `seedJobs(prisma: SeedPrisma): Promise<void>`
  - `seedResumeData(prisma: SeedPrisma): Promise<void>`
  - `seedAll(prisma: SeedPrisma): Promise<void>`
  - populated Resume API verification checks

- [ ] **Step 1: Write the failing populated Resume verification**

Modify `app-next/scripts/verify-api.ts`.

After the empty Resume assertions, insert:

```ts
const { seedResumeData } = await import("../prisma/seed-data");
await seedResumeData(prisma);

const seededResumeResponse = await resume.GET();
assertEqual(seededResumeResponse.status, 200, "seeded GET /api/resume should return 200");
const seededResume = await readJson(seededResumeResponse);
const seededVersions = seededResume.resumeVersions as JsonObject[];
const seededProjects = seededResume.projectExperiences as JsonObject[];
const seededSkillTags = seededResume.skillTags as string[];

assertEqual(seededVersions.length, 3, "seeded resumeVersions count should match mock data");
assertEqual(
  seededVersions[0]?.name,
  "AI 应用方向",
  "first seeded resume version should preserve order",
);
assertEqual(seededProjects.length, 3, "seeded projectExperiences count should match mock data");
assert(
  Array.isArray(seededProjects[0]?.tags),
  "project experience tags should deserialize to an array",
);
assertEqual(
  (seededProjects[0]?.tags as string[])[0],
  "RAG",
  "project experience tags should preserve order",
);
assertEqual(seededSkillTags.length, 11, "seeded skillTags count should match mock data");
assertEqual(seededSkillTags[0], "React", "first skill tag should preserve order");
log("GET /api/resume returns seeded resume data");
```

- [ ] **Step 2: Run verification to confirm RED**

Run from `app-next/`:

```powershell
npm run verify:api
```

Expected: FAIL because `../prisma/seed-data` does not exist.

- [ ] **Step 3: Create deterministic seed helpers**

Create `app-next/prisma/seed-data.ts`:

```ts
import type { PrismaClient } from "@prisma/client";
import {
  jobs,
  projectExperiences,
  resumeVersions,
  skillTags,
} from "../src/data/mock";

export type SeedPrisma = Pick<
  PrismaClient,
  "job" | "resumeVersion" | "projectExperience" | "skillTag"
>;

export async function seedJobs(prisma: SeedPrisma): Promise<void> {
  await prisma.job.deleteMany();

  for (const [index, job] of jobs.entries()) {
    await prisma.job.create({
      data: {
        title: job.title,
        company: job.company,
        city: job.city,
        salary: job.salary,
        status: job.status,
        matchScore: job.matchScore,
        jd: job.jd,
        summary: job.summary,
        strengths: JSON.stringify(job.strengths),
        risks: JSON.stringify(job.risks),
        evidence: JSON.stringify(job.evidence),
        prep: JSON.stringify(job.prep),
        sortOrder: index,
      },
    });
  }
}

export async function seedResumeData(prisma: SeedPrisma): Promise<void> {
  await prisma.skillTag.deleteMany();
  await prisma.projectExperience.deleteMany();
  await prisma.resumeVersion.deleteMany();

  for (const [index, version] of resumeVersions.entries()) {
    await prisma.resumeVersion.create({
      data: {
        name: version.name,
        target: version.target,
        score: version.score,
        updated: version.updated,
        status: version.status,
        sortOrder: index,
      },
    });
  }

  for (const [index, experience] of projectExperiences.entries()) {
    await prisma.projectExperience.create({
      data: {
        title: experience.title,
        detail: experience.detail,
        tags: JSON.stringify(experience.tags),
        sortOrder: index,
      },
    });
  }

  for (const [index, label] of skillTags.entries()) {
    await prisma.skillTag.create({
      data: {
        label,
        sortOrder: index,
      },
    });
  }
}

export async function seedAll(prisma: SeedPrisma): Promise<void> {
  await seedJobs(prisma);
  await seedResumeData(prisma);
}
```

- [ ] **Step 4: Refactor the Prisma seed entrypoint**

Replace `app-next/prisma/seed.ts` with:

```ts
import { PrismaClient } from "@prisma/client";
import { seedAll } from "./seed-data";

// Seed the local DB with deterministic baseline data.
// Re-running this script clears and recreates the seeded tables.
const prisma = new PrismaClient();

async function main() {
  await seedAll(prisma);

  const [jobCount, resumeVersionCount, projectExperienceCount, skillTagCount] =
    await Promise.all([
      prisma.job.count(),
      prisma.resumeVersion.count(),
      prisma.projectExperience.count(),
      prisma.skillTag.count(),
    ]);

  console.log(
    `Seeded ${jobCount} jobs, ${resumeVersionCount} resume versions, ${projectExperienceCount} project experiences, ${skillTagCount} skill tags.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
```

- [ ] **Step 5: Run verification to confirm GREEN for populated Resume API**

Run from `app-next/`:

```powershell
npm run verify:api
```

Expected: PASS and include:

```text
[ok] GET /api/resume returns empty arrays on a fresh database
[ok] GET /api/resume returns seeded resume data
```

- [ ] **Step 6: Commit Task 2**

Run from the repository root:

```powershell
git status --short
git add app-next/prisma/seed-data.ts app-next/prisma/seed.ts app-next/scripts/verify-api.ts
git commit -m "feat: 增加简历种子数据"
```

Expected: commit succeeds with only Task 2 files staged.

---

### Task 3: Resume Page Reads Persisted Data

**Files:**
- Modify: `app-next/src/app/resume/page.tsx`

**Interfaces:**
- Consumes:
  - `getResumeData(): Promise<ResumeData>` from `app-next/src/lib/resume-data.ts`
  - Existing UI components from the current Resume page
- Produces:
  - `/resume` server-rendered page no longer imports Resume arrays from `app-next/src/data/mock.ts`
  - visible non-crashing error state when Resume data cannot be loaded

- [ ] **Step 1: Confirm the current page still uses mock Resume arrays**

Run from the repository root:

```powershell
Select-String -LiteralPath 'app-next/src/app/resume/page.tsx' -Pattern 'resumeVersions','projectExperiences','skillTags'
```

Expected: output shows the import from `@/data/mock` and the three render loops. This is the acceptance gap Task 3 closes.

- [ ] **Step 2: Update imports and add a safe loader**

In `app-next/src/app/resume/page.tsx`, replace:

```ts
import { resumeVersions, projectExperiences, skillTags } from "@/data/mock";
```

with:

```ts
import { getResumeData, type ResumeData } from "@/lib/resume-data";
```

Add this helper above `export default`:

```ts
async function loadResumePageData(): Promise<{
  data: ResumeData;
  error: string | null;
}> {
  try {
    return { data: await getResumeData(), error: null };
  } catch {
    return {
      data: {
        resumeVersions: [],
        projectExperiences: [],
        skillTags: [],
      },
      error: "简历数据暂时无法读取",
    };
  }
}
```

- [ ] **Step 3: Make the page component async and use persisted data**

Change:

```ts
export default function ResumePage() {
  return (
```

to:

```ts
export default async function ResumePage() {
  const { data, error } = await loadResumePageData();
  const { resumeVersions, projectExperiences, skillTags } = data;

  return (
```

Immediately after the opening `<div className="grid gap-4">`, insert:

```tsx
{error ? (
  <Card className="border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
    {error}
  </Card>
) : null}
```

Keep the existing table, project cards, and skill cloud render loops. They should now use the local constants destructured from `data`.

- [ ] **Step 4: Confirm the page no longer imports mock Resume arrays**

Run from the repository root:

```powershell
Select-String -LiteralPath 'app-next/src/app/resume/page.tsx' -Pattern '@/data/mock'
```

Expected: no output.

- [ ] **Step 5: Run build**

Run from `app-next/`:

```powershell
npm run build
```

Expected: PASS. `/resume` should compile as a server-rendered page using Prisma-backed data access.

- [ ] **Step 6: Commit Task 3**

Run from the repository root:

```powershell
git status --short
git add app-next/src/app/resume/page.tsx
git commit -m "feat: 接入简历持久化页面"
```

Expected: commit succeeds with only the Resume page staged.

---

### Task 4: Documentation Sync And Final Verification

**Files:**
- Modify: `README.md`
- Modify: `PROJECT_PLAN.md`
- Modify: `task_plan.md`
- Modify: `progress.md`

**Interfaces:**
- Consumes:
  - Completed Resume schema, API, seed, verification, and page changes from Tasks 1-3
  - Spec `docs/superpowers/specs/2026-07-05-resume-persistence-design.md`
- Produces:
  - Project docs that identify `Job` and Resume read data as persisted
  - Verification evidence recorded in `progress.md`

- [ ] **Step 1: Update project status docs**

Make these concrete documentation changes:

- In `README.md`, update current status so it says:
  - `Job` CRUD is persisted through Prisma + SQLite.
  - Resume versions, project experiences, and skill tags are persisted and read through `GET /api/resume`.
  - Analysis, Interview, and Review still use mock/static data.
- In `PROJECT_PLAN.md`, update the module table row for Resume so its data state is no longer mock-only. It should say the read path is persisted while upload/editing remains future work.
- In `task_plan.md`, add the Resume persistence baseline to completed work and keep the remaining work focused on Analysis, Interview, Review, upload parsing, AI/RAG, auth, and multi-user isolation.
- In `progress.md`, append a `2026-07-05 - Resume persistence implementation` section with files changed and verification commands.

- [ ] **Step 2: Run API verification**

Run from `app-next/`:

```powershell
npm run verify:api
```

Expected: PASS and include Resume empty + seeded data checks and existing Job API checks.

- [ ] **Step 3: Run production build**

Run from `app-next/`:

```powershell
npm run build
```

Expected: PASS with Next.js compiling API routes and pages successfully.

- [ ] **Step 4: Run documentation sanity checks**

Run from the repository root:

```powershell
Select-String -LiteralPath README.md,PROJECT_PLAN.md,task_plan.md -Pattern 'Resume','/api/resume','verify:api','app-next'
```

Expected: output shows active app, Resume persistence, API verification, and app path references in the updated docs.

- [ ] **Step 5: Commit Task 4**

Run from the repository root:

```powershell
git status --short
git add README.md PROJECT_PLAN.md task_plan.md progress.md
git commit -m "docs: 同步简历持久化状态"
```

Expected: commit succeeds with only documentation files staged.

- [ ] **Step 6: Inspect final status**

Run from the repository root:

```powershell
git status --short --branch
git log --oneline -5
```

Expected: the working tree is clean after commits. The latest commits are the Resume persistence implementation commits with Chinese commit messages.

## Self-Review

- Spec coverage: Task 1 covers Prisma models, migration, shared helper, read-only API, empty database response, centralized JSON parsing, and no new dependencies. Task 2 covers deterministic seed data, populated API response, tag array deserialization, and ordering. Task 3 covers the `/resume` page reading persisted data and not falling back to mock arrays. Task 4 covers documentation and required final verification.
- Scope check: The plan does not add upload parsing, editing forms, Analysis/Interview/Review persistence, LLM calls, embeddings, auth, or redesign.
- Placeholder scan: The plan contains concrete file paths, function names, commands, expected outcomes, SQL, TypeScript snippets, and commit messages.
- Type consistency: `ResumeData`, `ResumeVersionRow`, `ProjectExperienceRow`, `SkillTagRow`, `getResumeData`, `seedResumeData`, and `seedAll` are introduced before later tasks consume them.
