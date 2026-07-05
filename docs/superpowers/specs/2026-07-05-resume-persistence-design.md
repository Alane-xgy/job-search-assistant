# Resume Persistence Baseline Design

## Goal

Move the Resume page from static mock data to a verified database-backed read path.

This is a narrow Phase 3B extension. The work should prove the Resume domain can follow the same clean persistence pattern as `Job`: Prisma schema, seed data, API route, shared serialization helpers, page data loading, and isolated API verification.

## Scope

In scope:

- Persist the current Resume page data:
  - resume versions
  - project experiences
  - skill tags
- Add Prisma models and migration SQL for the Resume slice.
- Seed the Resume tables from the existing `app-next/src/data/mock.ts` data.
- Add `GET /api/resume`.
- Update `/resume` so it reads persisted data through the shared data-access path.
- Extend `npm run verify:api` to cover the Resume read path.
- Keep existing visual layout and copy unchanged as much as possible.

Out of scope:

- Resume upload, file parsing, PDF/DOCX extraction, or text chunking.
- Editing forms or CRUD actions for Resume data.
- Real LLM calls, RAG indexing, embeddings, or AI-generated resume optimization.
- Authentication, user ownership, or multi-user isolation.
- Persisting Analysis, Interview, or Review data.
- Redesigning the Resume page.

## Recommended Approach

Use a read-only persistence baseline.

The first Resume slice should create a reliable read path before adding write workflows. This keeps the scope close to the successful Job persistence pattern while reducing UI and validation risk. After this baseline passes verification, editing and upload flows can be added as separate focused slices.

## Data Model

Add three Prisma models:

- `ResumeVersion`
  - `id`
  - `name`
  - `target`
  - `score`
  - `updated`
  - `status`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `ProjectExperience`
  - `id`
  - `title`
  - `detail`
  - `tags`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`
- `SkillTag`
  - `id`
  - `label`
  - `sortOrder`
  - `createdAt`
  - `updatedAt`

`ResumeVersion.score` and `ResumeVersion.updated` remain strings for this baseline because the current UI presents display-ready values such as percentages and relative labels. A later editing or analytics slice can normalize those into numeric/date fields if needed.

`ProjectExperience.tags` is stored as a JSON string for consistency with the existing SQLite handling in `Job`. The frontend continues to receive `tags: string[]`.

## API

Add `app-next/src/app/api/resume/route.ts` with:

- `GET /api/resume`

Response shape:

```ts
{
  resumeVersions: ResumeVersion[];
  projectExperiences: ProjectExperience[];
  skillTags: string[];
}
```

Rows should be ordered by `sortOrder`, then `createdAt`, matching the current presentation order from `mock.ts`.

No write route is added in this round. Invalid methods are handled by Next.js defaults.

## Shared Data Access

Add a small Resume data boundary under `app-next/src/lib/`, for example:

- `resume-serialize.ts`
- or `resume-data.ts`

The boundary owns:

- raw Prisma row to domain object conversion
- JSON parsing for `ProjectExperience.tags`
- a `getResumeData()` helper shared by the API route and `/resume` page

This keeps the page from duplicating database queries and keeps the API response consistent with server-rendered page data.

## Page Behavior

`app-next/src/app/resume/page.tsx` remains a server component.

It should read Resume data through the shared helper and render the existing table, project cards, and skill cloud. The visual structure should remain stable. If the database read fails, the page should show a concise error or empty state instead of silently falling back to mock data. Failing loudly is preferable here because this slice is specifically meant to prove persistence.

## Seed Behavior

Update `app-next/prisma/seed.ts` to seed:

- Jobs
- Resume versions
- Project experiences
- Skill tags

The seed should be idempotent. It can clear and recreate the affected tables so repeated local setup produces the same baseline.

Seed ordering must preserve the order from `mock.ts` through `sortOrder`.

## Verification

Extend `app-next/scripts/verify-api.ts`.

Required checks:

1. A fresh temporary SQLite database returns empty arrays from `GET /api/resume`.
2. After inserting or seeding Resume rows in the temporary database, `GET /api/resume` returns:
   - 3 resume versions
   - 3 project experiences
   - the current skill tag list
3. A project experience returns `tags` as a real string array.
4. Resume data preserves ordering.
5. Existing Job API checks still pass.

The verification command must continue to:

- use a temporary SQLite database under `app-next/tmp/`
- apply committed migration SQL directly through Prisma Client
- avoid mutating `app-next/prisma/dev.db`
- disconnect Prisma and clean temporary files in `finally`

Required final commands:

```powershell
cd app-next
npm run verify:api
npm run build
```

## Error Handling

The API route should return `500` with a stable JSON error if the database read fails unexpectedly.

The page should show a non-crashing empty/error state for failed Resume data loading. It should not hide persistence failures by importing mock Resume arrays as a fallback.

JSON parsing for `ProjectExperience.tags` should fall back to an empty array if malformed stored data is encountered. That keeps bad rows from crashing the page while still making the missing tags visible in verification or UI review.

## Code Quality Rules

- Follow the existing Job persistence style.
- Keep serialization and JSON parsing centralized.
- Do not introduce new runtime dependencies.
- Do not add test-only branches to production route handlers.
- Keep the Resume page focused on rendering.
- Keep table ordering explicit through `sortOrder`.
- Keep seed logic deterministic and idempotent.
- Keep docs aligned with `app-next/` as the active app.

## Acceptance Criteria

- `prisma/schema.prisma` contains Resume persistence models.
- A committed migration creates the Resume tables.
- `prisma/seed.ts` seeds Jobs and Resume data deterministically.
- `GET /api/resume` returns persisted Resume page data.
- `/resume` no longer imports `resumeVersions`, `projectExperiences`, or `skillTags` directly from mock data.
- `npm run verify:api` covers the Resume read path and still covers Job API behavior.
- `npm run build` passes.
- No upload, AI/RAG, auth, or editing scope is introduced.
