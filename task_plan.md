# Task Plan: AI Internship Job-Search Assistant

## Goal

Build the AI internship job-search assistant from presentation prototype into a usable product baseline with verified persistence.

## Current Phase

The Phase 3B upload/parsing entry slice is complete: `/import` accepts resume PDF/text, JD text, and interview-record text, parses each into a structured preview through `POST /api/import/resume`, `/jd`, `/interview`, and appends the confirmed preview to existing data through the already-verified write endpoints (`PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review`) — never overwriting. Rule-based parsing sits behind a `ParseProvider` boundary so an LLM implementation can replace it without touching routes or UI. PDF extraction is isolated behind a runtime-computed dynamic import of the optional `pdf-parse` package, so text-paste paths keep working even if it is absent.

## Completed Phases

- [x] Confirm current workspace state and source plan/style references.
- [x] Choose prototype strategy: static HTML/CSS/JS first, no backend, no dependency install.
- [x] Add structural verification script before implementation.
- [x] Implement polished dashboard prototype using the existing style direction.
- [x] Generate image references for the missing navigation pages.
- [x] Extend the prototype into five clickable pages: job tracking, resume library, AI analysis, interview prep, and review notes.
- [x] Add static business data and render functions for the new pages.
- [x] Verify required sections, responsive hooks, and interaction wiring.
- [x] Migrate the prototype to Vite + React + TypeScript + Tailwind + shadcn/ui in `web/`.
- [x] Migrate the active app to Next.js App Router in `app-next/`.
- [x] Add Prisma + SQLite schema and seed data for `Job`.
- [x] Add `/api/jobs` and `/api/jobs/[id]` CRUD route handlers.
- [x] Connect Dashboard job list, create, edit, and delete actions to the API.
- [x] Add `npm run verify:api` with isolated temporary SQLite verification.
- [x] Verify Job API success paths and core error paths.
- [x] Synchronize README, project plan, and task plan with the active app state.
- [x] Add `PUT /api/resume` with payload validation and transactional rebuild of resume versions, project experiences, and skill tags.
- [x] Split `/resume` into a server data wrapper and a client editor with read-only default, edit/cancel/save, row add/delete, and comma-separated tag editing.
- [x] Approve the Workbench read-only persistence design direction for `Analysis / Interview / Review`.
- [x] Add Workbench Prisma models, migration, seed data, `GET /api/workbench`, API verification, and dynamic DB-backed `/analysis`, `/interview`, and `/review` pages.
- [x] Add write/edit flows for `Analysis / Interview / Review`: module-specific `PUT` routes, validation, transactional module saves, RED/GREEN API verification, and server-wrapper + client-editor page splits.
- [x] Add the upload/parsing entry: `ParseProvider` rule-based parser + append-merge helpers, `pdf-parse`-backed PDF extraction behind an optional dynamic import, `POST /api/import/resume` `/jd` `/interview` preview routes, RED/GREEN API verification, and the `/import` page with editable preview + confirm-to-append.

## Decisions

- `app-next/` is the active product app.
- The root static prototype and `web/` Vite version remain as historical references.
- SQLite is acceptable for the current local/product-baseline phase.
- SQLite has no native array/JSON column in the current Prisma setup, so `strengths/risks/evidence/prep` are stored as JSON strings and converted in `src/lib/job-serialize.ts`.
- `npm run verify:api` must use a temporary SQLite database and must not mutate `app-next/prisma/dev.db`.
- Missing DELETE now checks existence before deleting, so normal 404 behavior does not rely on Prisma error logging.
- Import parsing only produces a preview; confirmed previews are appended client-side through the existing verified write endpoints (`PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review`), never overwriting existing data.
- Parsing lives behind a `ParseProvider` interface so the rule-based implementation can be swapped for an LLM later without touching import routes or UI.
- `pdf-parse` is an optional dependency loaded via a runtime-computed dynamic import; if it is absent, only the PDF upload path degrades to a paste-text fallback while JD-paste and interview-paste keep working.

## Remaining Work

- [ ] Add API routes and editing flows for future remaining domain models.
- [ ] Replace the rule-based `ParseProvider` with an LLM-backed implementation.
- [ ] Add LLM matching, keyword extraction, interview question generation, and RAG evidence retrieval.
- [ ] Add authentication and multi-user isolation before real deployment.

## Verification Commands

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

## Errors Encountered

| Error | Attempt | Resolution |
|---|---|---|
| `rg --files` access denied | Initial workspace scan | Switched to PowerShell native file listing |
| `request_user_input` unavailable in Default mode | Attempted prototype format confirmation | Proceeding with recommended static prototype |
| Browser commands not found in PATH | Visual screenshot discovery | Verified with static checks and direct-open HTML delivery |
| Auto approval returned 429 while workspace was read-only | First large HTML patch attempt after resume | Waited for writable workspace and retried with scoped patches |
| `node .\verify-prototype.mjs` failed on missing `data-page-target="dashboard"` | Red check before adding pages | Added page targets, page sections, render functions, and page styles |
| `prisma migrate deploy` failed with `Schema engine error` for a temp SQLite DB | First API verification implementation | Verification now applies committed `migration.sql` statements to an isolated temp DB through Prisma Client |
| Missing DELETE returned 404 but printed `prisma:error` | API verification output review | DELETE now checks existence before delete, avoiding the Prisma P2025 logging path |
| `Select-String` treated `???` as an invalid regex | Workbench spec placeholder scan | Re-run placeholder scan with `-SimpleMatch` for literal matching |
