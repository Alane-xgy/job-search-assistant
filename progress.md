# Progress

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
