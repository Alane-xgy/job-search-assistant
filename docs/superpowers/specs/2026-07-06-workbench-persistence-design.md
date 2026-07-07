# Workbench Read-Only Persistence Design

## Goal

Move the remaining static Workbench pages from mock arrays to verified database-backed read paths.

This is the next Phase 3B persistence slice after `Job` CRUD and editable Resume persistence. It should persist the current `Analysis`, `Interview`, and `Review` page data without changing the product experience or introducing real LLM/RAG behavior yet.

## Scope

In scope:

- Persist the current `Analysis` page data:
  - analysis keywords
  - resume optimization recommendations
  - analysis citations
- Persist the current `Interview` page data:
  - upcoming interviews
  - interview questions
  - interview focus items
- Persist the current `Review` page data:
  - review records
  - review questions
  - improvement plan items
- Add Prisma models and committed migration SQL for those tables.
- Seed the new tables from the existing `app-next/src/data/mock.ts` arrays.
- Add a shared server data boundary under `app-next/src/lib/`.
- Add read-only API access for the combined Workbench data.
- Update `/analysis`, `/interview`, and `/review` to read persisted data.
- Extend `npm run verify:api` to cover fresh and seeded Workbench data.

Out of scope:

- Editing flows or CRUD forms for Analysis, Interview, or Review.
- Generating reports, interview questions, or review summaries with an LLM.
- Resume/JD upload, parsing, embeddings, vector search, or RAG indexing.
- Authentication, user ownership, or multi-user isolation.
- Redesigning the three pages.
- Reworking the existing `Job` and `Resume` persistence behavior.

## Recommended Approach

Use a read-only persistence baseline.

The current mainline is to remove mock-backed product pages one slice at a time. A read-only baseline gives the three remaining pages the same durable foundation as Resume had before its editor was added. It also avoids coupling persistence work to unresolved product questions about how users should edit generated AI analysis, interview prep, and review notes.

## Data Model

Add one table per displayed collection:

- `AnalysisKeyword`
  - `id`
  - `label`
  - `weight`
  - `score`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `AnalysisRecommendation`
  - `id`
  - `text`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `AnalysisCitation`
  - `id`
  - `source`
  - `quote`
  - `reason`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `UpcomingInterview`
  - `id`
  - `role`
  - `company`
  - `time`
  - `round`
  - `focus`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `InterviewQuestion`
  - `id`
  - `topic`
  - `question`
  - `level`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `InterviewFocusItem`
  - `id`
  - `text`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `ReviewRecord`
  - `id`
  - `company`
  - `role`
  - `round`
  - `result`
  - `score`
  - `issue`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `ReviewQuestion`
  - `id`
  - `topic`
  - `question`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `ImprovementItem`
  - `id`
  - `title`
  - `detail`
  - `status`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`

Each model mirrors an existing TypeScript type or simple string array in `src/types.ts` and `src/data/mock.ts`. This keeps the baseline easy to verify and avoids prematurely designing relational links that will likely change once real AI generation and user ownership are introduced.

All displayed lists must order by `sortOrder`, then `createdAt`.

## API

Add a read-only aggregate endpoint:

- `GET /api/workbench`

Response shape:

```ts
{
  analysis: {
    keywords: AnalysisKeyword[];
    recommendations: string[];
    citations: AnalysisCitation[];
  };
  interview: {
    upcomingInterviews: UpcomingInterview[];
    questions: InterviewQuestion[];
    focusItems: string[];
  };
  review: {
    records: ReviewRecord[];
    questions: ReviewQuestion[];
    improvementPlan: ImprovementItem[];
  };
}
```

This aggregate endpoint keeps verification compact and matches the UI's current page grouping. If later editing flows need narrower routes, they can add module-specific endpoints without changing this read contract.

## Shared Data Access

Add `app-next/src/lib/workbench-data.ts`.

The boundary owns:

- `getAnalysisData()`
- `getInterviewData()`
- `getReviewData()`
- `getWorkbenchData()`
- row-to-domain conversion where needed
- stable ordering for all lists

The API route and server pages should use these helpers instead of querying Prisma directly.

## Page Behavior

`/analysis`, `/interview`, and `/review` remain server-rendered pages.

Each page should:

- export `dynamic = "force-dynamic"` so request-time data is read from SQLite
- read its data through `workbench-data.ts`
- preserve the existing layout and component structure
- show a concise non-crashing error state if the database read fails
- avoid importing the persisted page arrays from `src/data/mock.ts`

Static visual scaffolding that is not part of this slice, such as the current `EvidenceMap` component, can remain unchanged.

## Seed Behavior

Update `app-next/prisma/seed-data.ts` with:

- `seedWorkbenchData(prisma)`
- `seedAll(prisma)` calling Jobs, Resume, and Workbench seeders

The seeder should clear and recreate the new Workbench tables. Re-running seed locally must produce the same row counts and display ordering.

`app-next/prisma/seed.ts` should report the new seeded counts so local setup output reflects the expanded persistence baseline.

## Verification

Extend `app-next/scripts/verify-api.ts`.

Required checks:

1. A fresh temporary SQLite database returns empty arrays from `GET /api/workbench`.
2. After `seedWorkbenchData(prisma)`, `GET /api/workbench` returns the seeded counts:
   - 4 analysis keywords
   - 3 analysis recommendations
   - 3 analysis citations
   - 2 upcoming interviews
   - 4 interview questions
   - 5 interview focus items
   - 3 review records
   - 3 review questions
   - 3 improvement plan items
3. Ordering is preserved for at least one list in each page group.
4. Existing Job and Resume API checks still pass.

The verification command must continue to:

- create an isolated SQLite database under `app-next/tmp/`
- apply committed migration SQL through Prisma Client
- avoid mutating `app-next/prisma/dev.db`
- disconnect Prisma and clean temporary files in `finally`

Required final commands:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

## Error Handling

`GET /api/workbench` should return a stable JSON `500` response if the database read fails.

The pages should catch data-loading failures and render a compact error card. They should not silently fall back to mock data, because this slice is specifically verifying persistence.

No validation logic is required in this baseline because the API is read-only. Input validation belongs to later write routes.

## Code Quality Rules

- Follow the existing `Job` and `Resume` persistence patterns.
- Keep Prisma access behind `src/lib/workbench-data.ts`.
- Keep the three pages focused on rendering.
- Do not add new runtime dependencies.
- Do not add test-only branches to production code.
- Keep seed behavior deterministic and idempotent.
- Keep `sortOrder` explicit for every displayed collection.
- Keep docs aligned with `app-next/` as the active app.

## Acceptance Criteria

- `prisma/schema.prisma` contains the nine Workbench read models.
- A committed migration creates the new tables.
- `prisma/seed-data.ts` seeds Workbench data from the existing mock arrays.
- `GET /api/workbench` returns persisted Analysis, Interview, and Review data.
- `/analysis`, `/interview`, and `/review` no longer import their displayed arrays directly from `src/data/mock.ts`.
- `npm run verify:api` covers Workbench fresh and seeded read paths while keeping Job and Resume checks green.
- `npm run build` passes.
- No editor, upload, LLM/RAG, auth, or redesign scope is introduced.
