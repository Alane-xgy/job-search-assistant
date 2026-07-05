# Phase 3B Closeout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Complete the Phase 3B baseline by adding repeatable Job API verification, package scripts, and synchronized project documentation.

**Architecture:** Keep `app-next/` as the active Next.js App Router application. Add one route-handler integration script that runs against an isolated SQLite database and calls existing API route handlers directly. Update docs to describe the current Next.js + Prisma state and the next larger phases.

**Tech Stack:** Next.js 15, React 19, TypeScript, Prisma 6, SQLite, Node.js 24, tsx.

## Global Constraints

- Do not persist `Resume`, `Analysis`, `Interview`, or `Review` in this round.
- Do not add authentication, real LLM calls, upload parsing, vector storage, or RAG infrastructure.
- Do not rework visual design or page layout.
- Do not add runtime dependencies.
- Keep route validation centralized in `app-next/src/lib/job-serialize.ts`.
- Keep verification isolated from `app-next/prisma/dev.db`.
- Required final verification: `npm run verify:api` and `npm run build` from `app-next/`.

---

## File Structure

- Create `app-next/scripts/verify-api.ts`: route-handler integration checks for Job CRUD and error paths.
- Modify `app-next/package.json`: add `verify:api` script using existing `tsx`.
- Modify `app-next/src/app/api/jobs/[id]/route.ts`: return missing DELETE as 404 without triggering Prisma error logging.
- Modify `README.md`: point users to `app-next/` as the active app and list verification commands.
- Modify `PROJECT_PLAN.md`: update technical status and Phase 3B completion.
- Modify `task_plan.md`: update current phase and completed Phase 3B closeout tasks.
- Modify `progress.md`: append this session's closeout log.

### Task 1: Job API Verification Script

**Files:**
- Create: `app-next/scripts/verify-api.ts`
- Modify: `app-next/package.json`
- Modify: `app-next/src/app/api/jobs/[id]/route.ts`

**Interfaces:**
- Consumes:
  - `GET` and `POST` from `app-next/src/app/api/jobs/route.ts`
  - `GET`, `PATCH`, and `DELETE` from `app-next/src/app/api/jobs/[id]/route.ts`
  - Committed migration SQL files under `app-next/prisma/migrations/`
- Produces:
  - `npm run verify:api`
  - A zero-exit integration check that prints one line per checked behavior.
  - DELETE missing-record handling that returns 404 without relying on Prisma P2025 exceptions.

- [ ] **Step 1: Write the failing verification entrypoint**

Add this script to `app-next/package.json`:

```json
"verify:api": "tsx scripts/verify-api.ts"
```

Create `app-next/scripts/verify-api.ts` with a single failing assertion so the new command proves it is wired:

```ts
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

assert(false, "verify-api script is wired but not implemented yet");
```

- [ ] **Step 2: Run the new command and verify RED**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: FAIL with `verify-api script is wired but not implemented yet`.

- [ ] **Step 3: Implement isolated database setup and route imports**

Replace `app-next/scripts/verify-api.ts` with a real script that:

- creates `app-next/tmp/verify-api-<timestamp>/verify.db`
- sets `process.env.DATABASE_URL = "file:<absolute sqlite path with forward slashes>"`
- reads committed `migration.sql` files and applies each SQL statement through Prisma Client
- dynamically imports both route modules after `DATABASE_URL` is set
- imports `prisma` from `src/lib/prisma` before route handlers so the temporary `DATABASE_URL` is used
- disconnects Prisma in `finally`
- removes the temp directory in `finally`

The script should use these helper signatures:

```ts
type JsonObject = Record<string, unknown>;

function assert(condition: unknown, message: string): asserts condition;
function assertEqual<T>(actual: T, expected: T, message: string): void;
async function readJson(response: Response): Promise<JsonObject>;
function jsonRequest(method: string, body: unknown): Request;
async function setupDatabase(): Promise<string>;
async function cleanup(dir: string): Promise<void>;
function log(message: string): void;
```

- [ ] **Step 4: Add successful CRUD checks**

In `main()`, call the handlers in this order:

```ts
const collection = await import("../src/app/api/jobs/route");
const item = await import("../src/app/api/jobs/[id]/route");

const initial = await collection.GET();
assertEqual(initial.status, 200, "GET /api/jobs should return 200");
assertEqual(((await readJson(initial)).jobs as unknown[]).length, 0, "initial jobs list should be empty");

const createResponse = await collection.POST(jsonRequest("POST", {
  title: "测试开发实习生",
  company: "规范科技",
  city: "上海",
  salary: "200-250/天",
  status: "APPLIED",
  matchScore: 88,
  jd: "负责 Next.js 应用和 API 验收。",
  summary: "适合验证 Phase 3B 数据链路。",
  strengths: ["Next.js", "Prisma"],
  risks: ["需要补充自动化测试"],
  evidence: [{ type: "project", title: "AI 求职助手", quote: "打通 Job CRUD", relevance: "直接相关" }],
  prep: [{ title: "复习 Prisma", detail: "确认 migration 和 CRUD 行为", priority: "high" }]
}));
assertEqual(createResponse.status, 201, "POST /api/jobs should return 201");
const created = (await readJson(createResponse)).job as JsonObject;
assert(typeof created.id === "string" && created.id.length > 0, "created job should include id");
assertEqual(created.title, "测试开发实习生", "created title should round-trip");
assertEqual(created.matchScore, 88, "created matchScore should round-trip");

const patchResponse = await item.PATCH(jsonRequest("PATCH", {
  status: "INTERVIEW",
  matchScore: 91,
  summary: "更新后进入面试阶段。"
}), { params: Promise.resolve({ id: created.id as string }) });
assertEqual(patchResponse.status, 200, "PATCH /api/jobs/[id] should return 200");
const patched = (await readJson(patchResponse)).job as JsonObject;
assertEqual(patched.status, "INTERVIEW", "patched status should persist");
assertEqual(patched.matchScore, 91, "patched matchScore should persist");

const getOneResponse = await item.GET(new Request("http://local.test/api/jobs"), {
  params: Promise.resolve({ id: created.id as string }),
});
assertEqual(getOneResponse.status, 200, "GET /api/jobs/[id] should return 200");
assertEqual(((await readJson(getOneResponse)).job as JsonObject).summary, "更新后进入面试阶段。", "GET one should return patched summary");

const deleteResponse = await item.DELETE(new Request("http://local.test/api/jobs"), {
  params: Promise.resolve({ id: created.id as string }),
});
assertEqual(deleteResponse.status, 200, "DELETE /api/jobs/[id] should return 200");
assertEqual((await readJson(deleteResponse)).ok, true, "DELETE should return ok true");
```

- [ ] **Step 5: Add error-path checks**

Add these assertions after the successful CRUD path:

```ts
const invalidJson = await collection.POST(new Request("http://local.test/api/jobs", {
  method: "POST",
  body: "{not json",
  headers: { "Content-Type": "application/json" },
}));
assertEqual(invalidJson.status, 400, "invalid JSON should return 400");
assertEqual((await readJson(invalidJson)).error, "请求体不是合法 JSON", "invalid JSON error should be stable");

const invalidCreate = await collection.POST(jsonRequest("POST", {
  title: "",
  company: "",
  city: "",
  matchScore: 200,
}));
assertEqual(invalidCreate.status, 400, "invalid create payload should return 400");
assert(String((await readJson(invalidCreate)).error).includes("岗位名称不能为空"), "invalid create should mention title");

const emptyPatch = await item.PATCH(jsonRequest("PATCH", {}), {
  params: Promise.resolve({ id: "missing-id" }),
});
assertEqual(emptyPatch.status, 400, "empty PATCH should return 400");
assertEqual((await readJson(emptyPatch)).error, "没有可更新的字段", "empty PATCH error should be stable");

const missingGet = await item.GET(new Request("http://local.test/api/jobs"), {
  params: Promise.resolve({ id: "missing-id" }),
});
assertEqual(missingGet.status, 404, "missing GET should return 404");
assertEqual((await readJson(missingGet)).error, "岗位不存在", "missing GET error should be stable");

const missingDelete = await item.DELETE(new Request("http://local.test/api/jobs"), {
  params: Promise.resolve({ id: "missing-id" }),
});
assertEqual(missingDelete.status, 404, "missing DELETE should return 404");
assertEqual((await readJson(missingDelete)).error, "岗位不存在", "missing DELETE error should be stable");
```

- [ ] **Step 6: Run verification and iterate to GREEN**

Run:

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: PASS and print checks for list/create/update/get/delete/error paths.

- [ ] **Step 7: Commit Task 1**

```powershell
git add app-next/package.json app-next/scripts/verify-api.ts
git commit -m "test: add job api verification"
```

### Task 2: Project Documentation Sync

**Files:**
- Modify: `README.md`
- Modify: `PROJECT_PLAN.md`
- Modify: `task_plan.md`
- Modify: `progress.md`

**Interfaces:**
- Consumes:
  - Spec `docs/superpowers/specs/2026-07-05-phase-3b-closeout-design.md`
  - API verification command `npm run verify:api`
- Produces:
  - Docs that identify `app-next/` as the active app.
  - Phase 3B status that says Job persistence is complete and later phases remain.

- [ ] **Step 1: Update README**

Replace the static-prototype-only README with a current project overview:

```md
# AI 实习求职助手

当前主应用位于 `app-next/`：Next.js 15 + React 19 + TypeScript + Tailwind + Prisma + SQLite。

根目录的 `index.html` / `styles.css` / `app.js` 和 `web/` Vite 版本保留为早期原型与迁移参考。

## 当前状态

- Phase 1：静态 HTML/CSS/JS 高保真原型完成。
- Phase 2：Vite React + shadcn/ui 迁移完成。
- Phase 3B：Next.js App Router、Prisma、SQLite、Job CRUD API、岗位新增/编辑/删除链路完成。

## 本地运行

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

## 验证

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

`npm run verify:api` 使用临时 SQLite 数据库，不会修改 `app-next/prisma/dev.db`。
```

- [ ] **Step 2: Update project plan and task plan**

Update `PROJECT_PLAN.md` and `task_plan.md` so they state:

- Active app: `app-next/`
- Phase 3B Job persistence baseline is complete.
- `Job` is persisted; `Resume / Analysis / Interview / Review` remain mock/static.
- Next recommended work is either the remaining domain models or real AI/RAG.

- [ ] **Step 3: Append progress entry**

Append a `2026-07-05 — Phase 3B 收口` section to `progress.md` with:

- Verification script added.
- Isolated temporary SQLite database used.
- Documentation synchronized.
- Commands run and results.

- [ ] **Step 4: Run doc sanity checks**

Run:

```powershell
Select-String -LiteralPath README.md,PROJECT_PLAN.md,task_plan.md -Pattern 'app-next','verify:api','Phase 3B'
```

Expected: all three docs mention the active app and Phase 3B closeout.

- [ ] **Step 5: Commit Task 2**

```powershell
git add README.md PROJECT_PLAN.md task_plan.md progress.md
git commit -m "docs: sync phase 3b status"
```

### Task 3: Final Verification

**Files:**
- No new files.
- Verify full working tree.

**Interfaces:**
- Consumes:
  - `npm run verify:api`
  - `npm run build`
- Produces:
  - Evidence that Phase 3B closeout meets the spec.

- [ ] **Step 1: Run API verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: exit 0, all API checks printed as passed.

- [ ] **Step 2: Run production build**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: exit 0, Next.js compiles routes and type checks successfully.

- [ ] **Step 3: Inspect git status**

```powershell
cd C:\Users\Alane\Documents\求职
git status --short --branch
```

Expected: branch `codex/phase-3b-closeout`, no unstaged changes after commits.

- [ ] **Step 4: Final report**

Report:

- files changed
- commits created
- verification commands and outcomes
- remaining work: non-Job data models and real AI/RAG

## Self-Review

- Spec coverage: Task 1 covers isolated API verification and package script. Task 2 covers documentation sync. Task 3 covers required final verification.
- Placeholder scan: no placeholder markers or unspecified implementation steps.
- Type consistency: script helper names and route handler signatures match the current Next.js route files.
