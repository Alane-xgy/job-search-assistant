# Progress

## 2026-07-07 - RAG evidence retrieval (EvidenceChunk + traceable sourceId)

- Implemented slice B of `docs/superpowers/plans/2026-07-07-generation-and-rag.md`: replaced the model/stub-fabricated "weak evidence" citations with retrieval-bound citations that carry a traceable `sourceId` back to a real source row. Scope confirmed with the user as **Analysis-only** strong binding; interview/review keep their existing output shape and reuse the same index as infrastructure.
- Schema: added the `EvidenceChunk` model (`sourceType` / `sourceId` / `sourceRef` / `content` / `keywords` JSON / optional `jobId` / `sortOrder`, indexed on `jobId` and `sourceType`) and two backward-compatible columns on `AnalysisCitation` (`sourceId` / `sourceType`, default `""`). Migration `20260707120000_add_evidence_chunks` applied to `dev.db`; Prisma Client regenerated.
- Added `app-next/src/lib/evidence-index.ts`: `rebuildEvidenceIndex(client?)` clears and rebuilds global chunks (resume projects, skills, review records/questions) directly from raw Prisma rows so each chunk keeps its originating row `id`; `indexJobJd(jobId)` splits a job JD into paragraph chunks lazily; `retrieveEvidence(query, { jobId, limit })` scores candidates by keyword overlap. `score` is the raw integer overlap count (so `score >= 1` means "at least one shared keyword" regardless of chunk size) and a log-normalized `rank` is used for ordering only — this fixes a real bug where CJK phrase tokens would normalize below a fractional threshold and drop true matches to 待验证.
- Accepting a Prisma handle on `rebuildEvidenceIndex` (defaulting to the app singleton, typed via a `Pick`ed `EvidenceIndexPrisma`) lets the seed script rebuild through its own client without a second singleton.
- Generation binding: `analysis-generate.ts` now calls `indexJobJd(jobId)` then `bindCitations()` after the provider runs. Each candidate citation is matched against the index; a hit rewrites it to quote the real chunk and anchors `sourceId` to the `EvidenceChunk.id` (with `sourceType`), while a miss is labeled `（待验证）` and never pretends to be sourced. This is provider-agnostic — both the stub and a real LLM go through the same binding.
- Validation passthrough: `validateAnalysisInput` reads optional `sourceId` / `sourceType` (present-only, must be strings) and `getAnalysisData` / `saveAnalysisData` round-trip them, so a traceable citation survives `PUT` → `GET`. `AnalysisCitation` in `types.ts` gained the two optional fields.
- Added `POST /api/evidence/reindex` (`force-dynamic`) to rebuild the global index on demand, and `seedEvidenceIndex` in `seed-data.ts` wired into `seedAll` so a fresh seed produces retrievable chunks.
- Frontend: `AnalysisEditor` read-only citation cards now show a 可追溯 badge when `sourceId` is present and a 待验证 badge otherwise, satisfying the plan's "no unsourced suggestion may masquerade as evidence" acceptance.
- Extended `scripts/verify-api.ts` test-first (RED → GREEN): reindex produces chunks each with non-empty `sourceId`/`sourceType`; `retrieveEvidence` top hit for a project title anchors to that project row; generated citations are either evidence-bound (with a `sourceId` that exists in `EvidenceChunk` — no orphans) or 待验证; and `sourceId`/`sourceType` survive the `PUT /api/workbench/analysis` round-trip.
- Verification: `npm run verify:api` passed with all prior checks plus the four new RAG checks; `npm run build` passed with `/api/evidence/reindex` dynamic; `npm run db:migrate` + `npm run db:seed` applied the migration and reseeded `dev.db` (now including evidence chunks).
- Debug notes: a first `build` failed on a duplicate `indexJobJd` import (removed); the first `verify:api` failed because Prisma Client had not been regenerated after the schema change (`createMany` rejected `sourceId`) — regenerating the client fixed it. The classifier was intermittently unavailable during this slice, so the verification commands were run manually in the terminal.
- Scope: interview/review citations, vector-based retrieval, auth, and multi-user isolation remain later work.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and this file with the completed RAG evidence-retrieval slice.

## 2026-07-07 - Extend generation to interview and review

- Implemented slice A of `docs/superpowers/plans/2026-07-07-generation-and-rag.md`: extended LLM structured generation from Analysis to Interview and Review, following the same provider-boundary + stub-fallback + preview-only + RED/GREEN rhythm.
- Added `app-next/src/lib/generation.ts` as a shared-helper module (`tokenize`, `clampScore`, generic `resolveProvider(llm, stub)`) so the three generation modules stay symmetric without duplicating the `hasLlmKey()` branch. Refactored `analysis-generate.ts` to consume it; behavior unchanged, guarded by the existing `verify:api` analysis assertions.
- Added `app-next/src/lib/interview-generate.ts` and `review-generate.ts`, each mirroring `analysis-generate.ts`: a provider interface, a deterministic rule-based stub, a real LLM provider (output validated by the existing `validateInterviewInput` / `validateReviewInput`), `resolve*Provider()`, `build*Input(jobId)`, and `generate*(jobId)`.
- Generation scope is deliberately narrow: interview generates only `questions` + `focusItems` (leaving `upcomingInterviews` empty — that is the user's own schedule); review generates only `questions` + `improvementPlan` (leaving `records` empty — those are the user's real interview outcomes). The stub intersects JD tokens with resume skills/project tags to derive topics and derives the improvement plan from the JD-vs-resume gap, with a fallback item so it always produces at least one entry.
- Created the two preview-only routes `app-next/src/app/api/workbench/interview/generate/route.ts` and `review/generate/route.ts`, symmetric to the analysis generate route: 400 for missing/unknown `jobId`, 502 on generation/validation failure, `{ preview, source }` on success, `force-dynamic`, never persisting.
- Wired the generation entry into `InterviewEditor.tsx` and `ReviewEditor.tsx`: a job `<select>` (fetched from `/api/jobs`) + "AI 生成" button in the non-editing header, loading the preview into the draft and entering edit mode with a stub-source notice; the interview flow preserves the user's own `upcomingInterviews` and only replaces the generated sections.
- Extended `app-next/scripts/verify-api.ts` test-first: stub-determinism + `validate*Input` assertions for both modules (asserting the user-owned sections stay empty), and generate-route assertions covering 400 (missing/unknown job), 200 stub preview, `source === "stub"`, valid preview, and a no-persist check (`GET /api/workbench` module count unchanged after generation). Both paths use no network or key. Cleaned up two duplicate request-builder helpers left from an intermediate edit, keeping only `interviewGenerateJsonRequest` / `reviewGenerateJsonRequest`.
- Verification: `npm run verify:api` passed with all existing checks plus the four new interview/review checks; `npm run build` passed with `/api/workbench/interview/generate` and `/api/workbench/review/generate` dynamic in the build output.
- Scope: RAG chunk retrieval + `sourceId` binding (slice B), auth, and multi-user isolation remain later work.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and this file with the completed interview/review generation slice.

## 2026-07-06 - LLM analysis generation (provider boundary + stub fallback)

- Implemented the P1 LLM analysis-generation slice from `docs/superpowers/plans/2026-07-06-llm-analysis.md`, following its RED/GREEN verification order.
- Design principle: generation only *produces a preview*; it never writes to the DB. `POST /api/workbench/analysis/generate` assembles a job + resume context, calls the resolved provider, validates the output with the existing `validateAnalysisInput`, and returns `{ preview, source }`. The client loads the preview into the `AnalysisEditor` draft and enters edit mode so the user confirms before persisting through the already-verified `PUT /api/workbench/analysis`.
- Added `app-next/src/lib/llm-client.ts`: a minimal OpenAI-compatible chat client using native `fetch` (no SDK dependency). Reads `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` from the server env only; `hasLlmKey()` lets callers fall back to the stub. Forces `response_format: json_object`, uses a 30s abort timeout, and throws `LlmError` on any transport/status/shape failure.
- Added `app-next/src/lib/analysis-generate.ts`: an `AnalysisProvider` interface with `llmAnalysisProvider` (real, output validated by `validateAnalysisInput`) and a deterministic `stubAnalysisProvider` (rule-based: tokenize JD, score resume skills by JD coverage, derive recommendations, cite resume projects). `resolveAnalysisProvider()` picks LLM when a key is configured, otherwise the stub; `generateAnalysis(jobId)` returns `{ data, source } | null` (null when the job is missing).
- Created the preview-only route `app-next/src/app/api/workbench/analysis/generate/route.ts`: 400 for missing/unknown `jobId`, 502 on generation/validation failure, `{ preview, source }` on success. It delegates to `generateAnalysis` and never persists.
- Wired the generation entry into `app-next/src/app/analysis/AnalysisEditor.tsx`: a job `<select>` (fetched from `/api/jobs`) and an "AI 生成" button in the report header; on success the preview loads into the draft and enters edit mode, with a stub-source notice when no model is configured.
- Documented `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL` in `app-next/.env` (commented, no real values); the app falls back to the stub when the key is empty so the feature works offline.
- Fixed a compile-blocking drift from an earlier rewrite: `analysis-generate.ts` imported a non-existent `llmJsonCompletion` and called it with the wrong shape; corrected to `chatJson([...])` matching the client. Also removed a duplicate `generateJsonRequest` helper accidentally double-written in `verify-api.ts`.
- Extended `app-next/scripts/verify-api.ts` test-first: stub-determinism + `validateAnalysisInput` assertions, and generate-route assertions covering the 400 (missing/unknown job), 200 stub preview, `source === "stub"`, and a no-persist check (`GET /api/workbench` analysis unchanged after generation). The stub path uses no network or key.
- Verification: `npm run verify:api` passed with all existing checks plus the new stub-provider and generate-route checks. `npm run build` passed; `/api/workbench/analysis/generate` is dynamic and `/analysis` stays dynamic in the build output.
- Scope: this slice covers Analysis generation only. Interview/review generation, RAG chunk retrieval + `sourceId` binding, auth, and multi-user isolation remain later work.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and this file with the completed analysis-generation slice.

## 2026-07-06 - Import parsing entry (upload/paste -> preview -> append)

- Implemented the P1 upload/parsing slice from `docs/superpowers/plans/2026-07-06-import-parsing.md`, following its RED/GREEN verification order.
- Design principle: parsing only *produces a preview*; it never writes to the DB. Confirmed previews are merged client-side into current data and saved through the already-verified write endpoints (`PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review`), so no save/validation logic was duplicated. Merges append and never overwrite; skill tags de-dupe case-insensitively.
- Added `app-next/src/lib/parse-data.ts`: a `ParseProvider` interface with a `ruleBasedProvider` (resume text -> project experiences + skill tags; JD text -> job preview preserving full JD; interview text -> review records + questions) plus pure `mergeResumePreview` / `mergeReviewPreview` / `jobPreviewToInput` helpers. The provider boundary lets a future LLM implementation replace the rules without touching routes or UI.
- Added `app-next/src/lib/pdf-extract.ts`: `extractPdfText` behind a runtime-computed dynamic import of the optional `pdf-parse` package. A missing package throws `PdfUnavailableError` and the route degrades to a paste-text fallback; JD-paste and interview-paste never touch this module.
- Created three preview-only routes: `POST /api/import/resume` (multipart PDF or JSON `{text}`), `POST /api/import/jd`, and `POST /api/import/interview`. Each returns `{ preview }`, rejects empty input with 400, and returns 422 when PDF parsing is unavailable.
- Added `/import`: a `force-dynamic` server page + `ImportWorkbench` client component with three tabs (简历导入 / JD 导入 / 面试记录导入). Each tab parses, shows an editable preview, and appends on confirm with `router.refresh()`. Added an `/import` sidebar entry with an Upload icon.
- Extended `app-next/scripts/verify-api.ts` test-first: rule-parser unit assertions, append-merge assertions, and preview/400 assertions for the three import routes. First run failed RED on the missing `../src/app/api/import/resume/route` module; after implementation it passed GREEN.
- Installed the optional `pdf-parse` dependency so the PDF upload path is live (not only degraded). An earlier `npm install` attempt failed because a bogus `@types/pdf-parse@^20.19.29` version was requested; the types are unnecessary given the runtime-computed dynamic import, so only `pdf-parse` was installed.
- Verification: `npm run verify:api` passed with all Job/Resume/Workbench checks plus the new parse and import checks. `npm run build` passed; `/import` and the three `/api/import/*` routes are dynamic in the build output.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and this file with the completed upload/parsing baseline.

## 2026-07-06 - Workbench editing implementation

- Implemented the P0 Workbench editing slice from `docs/superpowers/plans/2026-07-06-workbench-editing.md`, following its RED/GREEN verification order.
- Extended `app-next/scripts/verify-api.ts` test-first: added a `workbenchJsonRequest` PUT helper, imports for the three future write routes, and assertions for `PUT /api/workbench/analysis`, `/interview`, `/review` covering replace-and-round-trip through `GET /api/workbench` plus invalid-payload 400s.
- Added validation helpers (`validateAnalysisInput` / `validateInterviewInput` / `validateReviewInput`) and transactional save helpers (`saveAnalysisData` / `saveInterviewData` / `saveReviewData`) to `app-next/src/lib/workbench-data.ts`. Each save clears and rebuilds only its module's tables inside one Prisma transaction with array-index `sortOrder`; `AnalysisKeyword.score` is validated as an integer 0-100; empty arrays are allowed so users can clear a section.
- Created three module-specific write routes: `app-next/src/app/api/workbench/analysis/route.ts`, `interview/route.ts`, `review/route.ts`. Each parses JSON, returns stable 400 errors for invalid JSON/payloads, saves via its helper, and returns a 500 on save failure. Module-specific routes ensure saving one page does not overwrite the other two.
- Split `/analysis`, `/interview`, and `/review` into `force-dynamic` server wrappers (`page.tsx`) that load persisted data and pass `initialData` + `loadError`, plus client editors (`AnalysisEditor.tsx`, `InterviewEditor.tsx`, `ReviewEditor.tsx`) that mirror the `ResumeEditor` pattern: read-only default, edit/cancel/save, per-row add/delete, stable ordering, save-error display, and `router.refresh()` after save. Read-mode visuals for all three pages were preserved.
- Verification: `npm run verify:api` passed with all 26 checks (Job, Resume, Workbench read, and the new Workbench write assertions). `npm run build` passed; `/analysis`, `/interview`, `/review`, and the three new `/api/workbench/*` routes are dynamic in the build output.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and this file with the completed editable Workbench persistence baseline.

## 2026-07-06 - Workbench editing implementation plan

- User asked for an implementation plan after the project plan completion pass.
- Interpreted the next plan as P0 from `PROJECT_PLAN.md`: editable persistence for `Analysis / Interview / Review`.
- Read the current Workbench read-only design and implementation plan, `workbench-data.ts`, `/api/workbench`, the three Workbench pages, Resume editor/save patterns, `verify-api.ts`, types, UI controls, and seed helpers.
- Wrote the implementation plan at `docs/superpowers/plans/2026-07-06-workbench-editing.md`.
- Chose module-specific write routes (`PUT /api/workbench/analysis`, `/interview`, `/review`) so saving one page does not overwrite unrelated Workbench modules.

## 2026-07-06 - Project plan completion pass

- User asked to fill the missing project-plan sections identified during the plan review.
- Expanded `PROJECT_PLAN.md` from a status-and-roadmap document into a fuller delivery plan with MVP acceptance criteria, prioritized milestones, AI/RAG technical approach, upload/parsing strategy, product metrics, risk table, expanded non-goals, and deeper verification/testing strategy.
- Tried the planning-with-files `session-catchup.py` helper again; it exited without a usable report, matching the earlier behavior.

## 2026-07-06 - Workbench persistence design

- User confirmed the mainline should continue with the remaining persistence work.
- Proposed and received approval for a read-only persistence baseline for `Analysis / Interview / Review`: persist the current displayed collections, add a `GET /api/workbench` aggregate endpoint, update the three pages to read from SQLite, and keep editors, upload parsing, real LLM/RAG, auth, and redesign out of scope.
- Wrote the design spec at `docs/superpowers/specs/2026-07-06-workbench-persistence-design.md`.
- Wrote the implementation plan at `docs/superpowers/plans/2026-07-06-workbench-persistence.md`; execution will start with a RED `verify:api` check for missing `GET /api/workbench`.
- Followed TDD: added Workbench assertions to `app-next/scripts/verify-api.ts`, ran `npm run verify:api`, and observed the expected RED failure on missing `src/app/api/workbench/route`.
- Added Workbench Prisma models, migration `20260706010000_add_workbench_persistence`, `seedWorkbenchData`, `src/lib/workbench-data.ts`, and `GET /api/workbench`.
- Ran `npm run db:generate`; Prisma Client generated successfully with the existing Prisma config deprecation warning.
- Ran `npm run verify:api`; result: passed with fresh and seeded Workbench checks plus existing Job/Resume checks.
- Updated `/analysis`, `/interview`, and `/review` to `force-dynamic` server pages that read from `workbench-data.ts` instead of mock arrays.
- Ran `npm run build`; result: passed, and `/analysis`, `/interview`, `/review`, and `/api/workbench` are dynamic routes.
- Ran `npm run db:migrate` and `npm run db:seed`; dev SQLite now has the Workbench tables and seeded rows.
- Synchronized `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and `progress.md` with the completed Workbench read-only persistence baseline.

## 2026-07-06 - Resume write API and editor

- Extended `app-next/scripts/verify-api.ts` test-first with `PUT /api/resume` success, GET round-trip after write, and invalid payload returning 400. The first run failed as expected on missing `PUT /api/resume`.
- Added `validateResumeInput` and `saveResumeData` in `app-next/src/lib/resume-data.ts`. Saving validates the full structured payload, then uses one Prisma transaction to clear and rebuild `ResumeVersion`, `ProjectExperience`, and `SkillTag` rows with array-index `sortOrder`.
- Added `PUT` to `app-next/src/app/api/resume/route.ts`, keeping `GET` intact and returning stable 400 errors for invalid JSON/payloads.
- Split `/resume`: `page.tsx` now only loads persisted data as a dynamic server wrapper, and `ResumeEditor.tsx` owns the read-only display plus edit/cancel/save interactions.
- The editor supports adding/deleting resume version rows and project rows. Project tags and skill tags edit as comma-separated text and are converted back to arrays before saving.
- Verification: `npm run verify:api` passed. Verification: `npm run build` passed; `/api/resume` and `/resume` are dynamic routes in the build output.
- Note: an attempted full-file delete patch for `page.tsx` was rejected by auto-review with a 429; continued with a safer update patch that preserved the file and replaced only its contents.

## 2026-07-05 - Resume persistence planning

- Resumed after Phase 3B closeout; confirmed `master` is synced with `origin/master` and has no working tree changes.
- Read `task_plan.md`, `progress.md`, `findings.md`, the current Prisma schema, Resume page, mock data, Job API routes, serializer, seed, and API verification script.
- Confirmed the next planned slice is a Resume persistence baseline: persist resume versions, project experiences, and skill tags while keeping upload parsing, AI/RAG, auth, and broader modules out of scope.
- Wrote the Resume persistence baseline design spec at `docs/superpowers/specs/2026-07-05-resume-persistence-design.md`.
- Wrote the Resume persistence implementation plan at `docs/superpowers/plans/2026-07-05-resume-persistence.md`.
- Tried the planning-with-files `session-catchup.py` helper once, but it exited without a usable report; proceeding from committed planning files and git status instead.

## 2026-07-05 - Resume persistence implementation

- Implemented the Resume persistence baseline from the committed plan, following its RED/GREEN verification steps.
- Added `ResumeVersion`, `ProjectExperience`, and `SkillTag` models to `app-next/prisma/schema.prisma` and the matching migration `prisma/migrations/20260705160000_add_resume_persistence/migration.sql`.
- Added `app-next/src/lib/resume-data.ts` (`getResumeData`, row converters, centralized `tags` JSON parsing) and the read-only `GET /api/resume` route at `app-next/src/app/api/resume/route.ts`.
- Added deterministic seed helpers in `app-next/prisma/seed-data.ts` (`seedJobs` / `seedResumeData` / `seedAll`) and refactored `prisma/seed.ts` to call them and report counts.
- Extended `app-next/scripts/verify-api.ts` with empty-database Resume assertions, seeded Resume assertions (3 versions, 3 projects, 11 skill tags, tag array + ordering), keeping all existing Job checks.
- Reworked `app-next/src/app/resume/page.tsx` into an async server component that reads persisted data through `getResumeData()`, added a visible error card, and set `export const dynamic = "force-dynamic"` so `/resume` reads the DB per request instead of being statically prerendered.
- Applied the new migration to `prisma/dev.db` and re-seeded it (4 jobs, 3 resume versions, 3 project experiences, 11 skill tags).
- Verification: `npm run verify:api` passed with the new Resume checks and all Job checks; `npm run build` passed and `/resume` is now marked dynamic (ƒ).
- Note: an earlier attempt to `git add` with backslash paths under this bash shell did not actually commit; re-committed all work with forward-slash paths and confirmed `git log` / clean tree afterward. Commit `1ec7892`.

## 2026-07-04

- Confirmed the active goal: build a visually complete, presentation-ready frontend prototype.
- Inspected the current workspace and found no existing frontend project.
- Read the existing project plan and style guide from the prior Codex thread.
- Chose static prototype implementation for speed, reliability, and visual polish.
- Added `verify-prototype.mjs` before implementation and confirmed it failed because `index.html` did not exist.
- Implemented the initial `index.html`, `styles.css`, `app.js`, and `README.md`.
- Ran `node .\verify-prototype.mjs`; result: `Prototype verification passed.`
- Generated visual references for: resume library, AI analysis, interview prep, and review notes.
- Re-ran `node .\verify-prototype.mjs` after expanding requirements; result: expected failure on missing `data-page-target="dashboard"`.
- Added five clickable prototype pages: 岗位追踪、简历库、AI 分析、面试准备、复盘.
- Replaced `app.js` with static product data, page switching, resume rendering, AI analysis rendering, interview rendering, and review rendering.
- Added page-level CSS for content cards, data tables, citations, question lists, improvement plans, and responsive layouts.
- Updated README and task plan to reflect the multi-page Phase 1 prototype.
- Ran `node .\verify-prototype.mjs`; result: `Prototype verification passed.`
- Ran `node --check .\app.js`; result: passed with no syntax output.
- Checked common placeholder markers; result: no matches.
- Checked UTF-8 replacement characters and key Chinese labels; result: `UTF-8 and key Chinese labels OK`.
- Investigated sidebar navigation scrolling on AI 分析 and 面试准备; root cause was hash assignment triggering browser anchor scrolling.
- Added verification coverage for navigation scroll behavior.
- Replaced direct hash assignment with `history.replaceState` and reset window/main workspace scroll to top on page switch.
- Ran `node .\verify-prototype.mjs`; result: `Prototype verification passed.`
- Ran `node --check .\app.js`; result: passed with no syntax output.

## 2026-07-04 — Vite React + shadcn/ui 迁移

- Scaffolded the `web/` Vite + React 18 + TypeScript project (Tailwind, PostCSS, path alias `@/`).
- Migrated visual tokens from `styles.css` into `web/src/index.css` `:root` and mapped them onto Tailwind color/radius/shadow scales in `tailwind.config.js`.
- Ported all static demo data from `app.js` into typed `web/src/data/mock.ts` + `web/src/types.ts`.
- Added shadcn core controls: Button (primary/secondary/ghost), Card, Badge, Input, Table, Progress.
- Built custom feature components: ScoreRing, PipelineLanes, EvidenceMap, and the AppLayout/Sidebar/Topbar/InsightPanel three-column shell.
- Wired react-router: `/`, `/resume`, `/analysis`, `/interview`, `/review`; unmatched routes redirect to dashboard; sidebar uses `NavLink` auto-highlight.
- Moved shared UI state (selectedId/query/status) into a React Context; InsightPanel derives from current route + selected job.
- Fixed a real styling bug: `index.css` initially used shadcn HSL-triple tokens (`--primary`) while the Tailwind config and components referenced full-value `--color-*` tokens, which left color classes unresolved. Rewrote tokens to literal color values matching the original prototype.
- Ran `npm run build`; result: built successfully (tsc + vite).
- Wrote `web/verify.mjs` acceptance script and ran `node verify.mjs`; result: `Prototype verification passed.`

## 2026-07-04 — 项目计划书

- 现有规划分散在 task_plan.md / progress.md / findings.md / 迁移设计规格中，缺少统一的项目计划书。
- 核对 `web/` 实际实现（组件、数据模型、依赖）与迁移规格一致，Phase 2 确认已完成。
- 新建 `PROJECT_PLAN.md`：产品定位、目标用户、5 个功能模块、技术现状、已完成阶段、Phase 3 后续路线（3A 前端交互深化 / 3B 后端持久化 / 3C 真实 AI+RAG）、非目标、验证策略、相关文档索引。

## 2026-07-04 — Next.js 15 迁移（Phase 3B 地基）

- 目标确认：用户要的是完整、功能齐全的求职产品，而不仅是纯前端交互深化（3A），因此选择迁移到 Next.js App Router，为后端 API / 数据持久化 / 真实 AI 打地基。
- 在 `app-next/` 新建 Next.js 15 + React 19 + TypeScript + Tailwind 3 + shadcn/ui 项目，`web/`（Vite 版）保留作参考。
- 从 `web/` 逐文件迁移：UI 控件（Button/Card/Badge/Input/Table/Progress）、特色件（ScoreRing/PipelineLanes/EvidenceMap/StatusBadge）、类型、mock 数据、lib、状态 Context、globals.css 视觉 token。
- react-router → App Router 改造：`NavLink`→`Link`+`usePathname`（Sidebar），`useLocation`→`usePathname`（AppLayout/InsightPanel），三栏骨架从 `<Outlet />` 改为包裹 `children`，客户端组件加 `"use client"`。
- 路由结构：`/`（Dashboard，client）、`/resume`、`/analysis`、`/interview`、`/review`（后四者为 server component）。
- 修正 `tailwind.config.ts` 的 `content` glob：从默认的 `./app`/`./components`/`./lib` 改为指向实际的 `./src/**`。
- 运行 `npm install`（110 包）后 `npm run build`：8 个页面全部编译并静态预渲染通过。

## 2026-07-05 — 数据持久化打通（Phase 3B 端到端）

- Prisma 版本从 7 降到 6.19.3（7 是破坏性大版本、文档被网络挡着，盲试风险高），Prisma Client 生成成功。
- 建库：`dev.db` 创建、`Job` 表建好、首次 migration 落盘。
- SQLite 无数组/JSON 列，`strengths/risks/evidence/prep` 以 JSON 字符串存储；`lib/job-serialize.ts` 负责 row↔Job 双向转换 + POST/PATCH 输入校验。
- 环境的 npm bin 没链进 PATH，`npx`/`tsx`/`next`/`prisma` CLI 都报「不是内部或外部命令」。统一绕过：用 `node` 直接调 `node_modules` 里各工具的真实入口（tsx 走 `dist/cli.mjs`）。
- 用该法跑通 `prisma/seed.ts`：4 个 mock 岗位灌进库并保留 dashboard 顺序（`sortOrder`），查库确认 4 条到位。
- API 路由（`app/api/jobs` GET/POST、`app/api/jobs/[id]` GET/PATCH/DELETE）已具备全套 CRUD，Next 15 动态 `params` 已 await。
- 前端从「同步读 mock」改为「fetch /api/jobs」：重写 `state/app-state.tsx`（加 jobs/loading/error/refresh + createJob/updateJob/deleteJob + 弹窗状态），`selectedJob` 变可空。
- 涟漪改造：`PipelineLanes` 改从 state 读岗位计数；`InsightPanel` 加 selectedJob 空态守卫；Dashboard 处理 loading/error/空态并接编辑/删除按钮；Topbar「新增」接 `openCreate`。
- 新建 `JobFormModal`（新增/编辑双模式，标量字段表单，AI 数组字段留给分析流不清空），挂进 `AppLayout` 全局可用。
- `node` 调 `next build`：编译成功、类型全绿，`/api/jobs` 与 `/api/jobs/[id]` 标为动态、Dashboard 客户端拉数据。mock→DB 端到端链路打通。

## 2026-07-05 — Phase 3B 收口

- 新增 `app-next/scripts/verify-api.ts`，通过 `npm run verify:api` 验证 Job API。
- 验证脚本使用 `app-next/tmp/` 下的临时 SQLite 数据库，不修改 `app-next/prisma/dev.db`。
- 因本环境中 `prisma migrate deploy` 对临时 SQLite 库报 `Schema engine error`，改为读取已提交的 `migration.sql` 并通过 Prisma Client 应用到临时库。
- 覆盖 API 成功路径：列表、新增、再次列表、更新、单条读取、删除、删除后列表。
- 覆盖 API 错误路径：非法 JSON、非法新增 payload、空 PATCH、缺失 GET、缺失 DELETE。
- 调整 `DELETE /api/jobs/[id]`：缺失记录先查存在并返回 404，避免用 Prisma P2025 异常路径承载正常 404 行为。
- 同步 `README.md`、`PROJECT_PLAN.md`、`task_plan.md`，明确 `app-next/` 是当前主应用，`Job` 已持久化，其他业务模型仍待落库。
- 已运行 `npm run verify:api`；结果：通过。`r`n- 已运行 `npm run build`；结果：通过，Next.js 生产构建和类型检查成功。
