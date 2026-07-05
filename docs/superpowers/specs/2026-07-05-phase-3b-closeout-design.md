# Phase 3B Closeout Design

## Goal

Make the current Next.js + Prisma + SQLite implementation a clean, verifiable Phase 3B baseline for the AI internship job-search assistant.

This round completes the existing persistence slice instead of expanding the product surface. The deliverable should make `app-next/` clearly usable as the active application, prove the `Job` CRUD path with repeatable checks, and bring the project documents back in sync with the code.

## Scope

In scope:

- Add a repeatable verification script for `Job` API behavior.
- Cover list, create, update, delete, invalid JSON, invalid payload, empty PATCH, and missing record paths.
- Keep verification self-contained so it does not mutate the developer's normal `prisma/dev.db`.
- Add package scripts that use the repository's existing dependency set.
- Update `task_plan.md`, `PROJECT_PLAN.md`, `README.md`, and `progress.md` to reflect the current Next.js app and Phase 3B status.
- Make small code quality adjustments only when needed by the verification work.

Out of scope:

- Persisting `Resume`, `Analysis`, `Interview`, or `Review` data.
- Adding authentication or multi-user isolation.
- Calling a real LLM, parsing uploads, or building vector/RAG infrastructure.
- Reworking the visual design or page layout.
- Replacing SQLite or changing the deployment target.

## Recommended Approach

Use a route-handler level integration script instead of spinning up a dev server.

The script will import the Next.js route handlers directly, set `DATABASE_URL` to a temporary SQLite file under the app workspace, run Prisma migrations against that file, and exercise the handlers with real `Request` objects. This keeps tests fast and deterministic while still validating the serializer, Prisma client, API status codes, and returned JSON shapes.

## Architecture

`app-next/` remains the active app:

- `src/app/api/jobs/route.ts` owns collection operations.
- `src/app/api/jobs/[id]/route.ts` owns single-record operations.
- `src/lib/job-serialize.ts` remains the boundary for row-to-domain conversion and input validation.
- `prisma/schema.prisma` remains the single database schema source.
- A new verification script under `app-next/scripts/` will own setup, route calls, assertions, and temporary database cleanup.

No new runtime dependencies are required. The implementation should use Node built-ins, Prisma CLI already present in `devDependencies`, and the existing TypeScript/tsx runtime.

## Data Flow

The verification script will:

1. Create a temporary database path inside `app-next/tmp/`.
2. Set `process.env.DATABASE_URL` before importing Prisma-backed route handlers.
3. Run `prisma migrate deploy` against the temporary database.
4. Import the route modules dynamically.
5. Call `GET /api/jobs` and assert the initial list is empty.
6. Call `POST /api/jobs` with a valid payload and assert `201` plus a complete returned job.
7. Call `GET /api/jobs` again and assert the created job is listed.
8. Call `PATCH /api/jobs/[id]` and assert changed scalar fields persist.
9. Call `GET /api/jobs/[id]` and assert the patched job is returned.
10. Call invalid request paths and assert the expected `400` or `404`.
11. Call `DELETE /api/jobs/[id]` and assert the record is removed.
12. Disconnect Prisma and remove the temporary database files.

## Error Handling

The verification script must fail fast with a clear assertion message. Route handlers should keep their current Chinese API error messages:

- Invalid JSON returns `400` with `请求体不是合法 JSON`.
- Invalid create/update payload returns `400` with validation details.
- Empty PATCH returns `400` with `没有可更新的字段`.
- Missing job returns `404` with `岗位不存在`.

If temporary database cleanup fails on Windows file locking, the script should still disconnect Prisma first and report the cleanup failure without hiding the actual test failure.

## Code Quality Rules

- Keep route handlers small and focused.
- Keep validation behavior centralized in `src/lib/job-serialize.ts`.
- Do not introduce test-only branches into production code.
- Prefer direct imports over broad barrel files.
- Avoid new dependencies unless the existing stack cannot reasonably do the job.
- Use explicit assertion helpers in the script so failures identify the broken behavior.
- Keep documentation aligned with the active app path: `app-next/`.

## Testing

Required commands after implementation:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

Expected result:

- `npm run verify:api` prints each API check and exits with code 0.
- `npm run build` completes type checking and production build successfully.

## Acceptance Criteria

- `app-next` has a repeatable API verification command.
- The verification command uses an isolated temporary SQLite database.
- The verification command exercises successful CRUD and core error paths.
- Documentation identifies `app-next/` as the current active app.
- Phase docs say Phase 3B Job persistence is complete and name the next larger work as remaining data models or real AI/RAG.
- The repository has no unrelated code churn.
