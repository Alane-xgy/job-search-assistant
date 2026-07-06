# Import & Parsing Entry Implementation Plan

> **For agentic workers:** Implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Follow test-first: add failing API verification before production code.

**Goal:** Add a P1 import/parsing entry so users can bring external content into the product: upload a resume PDF, paste a job description (JD), and paste an interview record. Each input is parsed into a structured, editable preview; after the user confirms, the parsed result is **appended** to existing data through the already-verified write endpoints.

**Architecture:** Parsing only *produces a preview* — it never writes to the database directly. Confirmation merges the preview into current data on the client, then saves through existing verified endpoints (`PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review`). This keeps all persistence on paths that `verify-api.ts` already covers. The parsing layer is a swappable `ParseProvider` so a future LLM provider can replace rule-based parsing without touching routes or UI.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6, SQLite, Tailwind, lucide-react icons, existing `npm run verify:api` script.

## Global Constraints

- `app-next/` is the active product app.
- Parsing produces previews only. It must not write to the database. Persistence stays on the existing verified endpoints.
- Confirmation is **append**, not replace: parsed items are added to current data, existing rows are preserved, skill tags are de-duplicated.
- The parsing layer must be a swappable provider (`ParseProvider`). The first version is rule-based; the interface must allow a future LLM provider with no route/UI change.
- Only PDF text extraction needs a new dependency. All three paste flows (resume text, JD text, interview text) must work and be testable even if the PDF library is unavailable.
- PDF text extraction must be isolated behind a dynamic import; a missing library degrades to a clear "请粘贴文本" message, never a crash.
- Parse routes reject empty/invalid input with stable Chinese `400` JSON errors, matching the existing convention (e.g. `请求体不是合法 JSON`).
- All new pure functions (parsers + merge helpers) must be unit-asserted in `verify-api.ts`.
- `npm run verify:api` must keep using a temporary SQLite database and must not mutate `app-next/prisma/dev.db`.

---

## File Structure

- Create `app-next/src/lib/parse-data.ts`: `ParseProvider` interface, rule-based provider, preview types, and merge helpers.
- Create `app-next/src/lib/pdf-extract.ts`: `extractPdfText(buffer)` behind a dynamic import with a clean unavailable-path error.
- Create `app-next/src/app/api/import/resume/route.ts`: `POST` accepting multipart PDF or `{ text }`, returns `{ preview }`.
- Create `app-next/src/app/api/import/jd/route.ts`: `POST` accepting `{ text }`, returns `{ preview }`.
- Create `app-next/src/app/api/import/interview/route.ts`: `POST` accepting `{ text }`, returns `{ preview }`.
- Create `app-next/src/app/import/page.tsx`: server wrapper that loads current resume/review data for merge context.
- Create `app-next/src/app/import/ImportWorkbench.tsx`: client component with three tabs (resume/JD/interview), parse → editable preview → confirm-append.
- Modify the sidebar navigation to add an `导入` entry linking to `/import`.
- Modify `app-next/scripts/verify-api.ts`: add RED/GREEN checks for the three `/api/import/*` routes, invalid payloads, and unit assertions for parsers + merge helpers.
- Add `pdf-parse` (and `@types/pdf-parse` if needed) as a dependency.
- Modify `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and `progress.md` after implementation and verification.

---

### Task 1: Parsing Layer And Merge Helpers

**Files:**
- Create: `app-next/src/lib/parse-data.ts`

**Interfaces:**
- Produces: `ParseProvider` interface with `parseResume`, `parseJd`, `parseInterview`.
- Produces: `ruleBasedProvider: ParseProvider` (default export or named).
- Produces: preview types `ResumeParsePreview`, `JobParsePreview`, `ReviewParsePreview`.
- Produces: merge helpers `mergeResumePreview`, `mergeReviewPreview`.

- [ ] **Step 1: Define preview types and the provider interface**

```ts
import type { ProjectExperience } from "@/types";
import type { JobInput } from "@/lib/job-serialize";
import type { ResumeData } from "@/lib/resume-data";
import type { ReviewData } from "@/lib/workbench-data";

export interface ResumeParsePreview {
  projectExperiences: ProjectExperience[];
  skillTags: string[];
}

export interface JobParsePreview {
  job: JobInput;
}

export interface ReviewParsePreview {
  records: ReviewData["records"];
  questions: ReviewData["questions"];
}

export interface ParseProvider {
  parseResume(text: string): ResumeParsePreview;
  parseJd(text: string): JobParsePreview;
  parseInterview(text: string): ReviewParsePreview;
}
```

- [ ] **Step 2: Implement the rule-based provider**

Rule-based heuristics (documented, deliberately simple — the editable preview is what guarantees quality):

- `parseResume`: split text into blocks on blank lines. Treat a block whose first line is short (a heading-like line) as a project: first line → `title`, rest → `detail`. Extract skill tags from any line starting with `技能`/`Skills` (split on `，,、;；/`). De-duplicate tags. `tags` on each project default to `[]`.
- `parseJd`: whole text → `job.jd`. Heuristic scalar extraction: first non-empty line → `title`; a line containing `公司`/`Company` → `company`; a line containing `城市`/`地点`/`City` → `city`. All other `JobInput` fields default (`status: "NOT_APPLIED"`, `matchScore: 0`, empty arrays) so the payload is valid for `POST /api/jobs`.
- `parseInterview`: split into lines. Lines starting with `Q`/`问`/`- ` become questions (`topic` defaults to `面试`); build a single `ReviewRecord` only if a company/role line is present, otherwise `records: []`. Keep it minimal; the preview is editable.

All three must trim inputs and tolerate messy whitespace. Empty/whitespace-only input returns empty collections (the route layer decides whether that is a 400).

- [ ] **Step 3: Implement merge helpers (append semantics)**

```ts
export function mergeResumePreview(current: ResumeData, preview: ResumeParsePreview): ResumeData {
  const skillTags = [...current.skillTags];
  for (const tag of preview.skillTags) {
    if (!skillTags.includes(tag)) skillTags.push(tag);
  }
  return {
    resumeVersions: current.resumeVersions,
    projectExperiences: [...current.projectExperiences, ...preview.projectExperiences],
    skillTags,
  };
}

export function mergeReviewPreview(current: ReviewData, preview: ReviewParsePreview): ReviewData {
  return {
    records: [...current.records, ...preview.records],
    questions: [...current.questions, ...preview.questions],
    improvementPlan: current.improvementPlan,
  };
}
```

JD import has no merge helper: a parsed JD becomes a new job via `POST /api/jobs`, which already appends.

- [ ] **Step 4: Export a default provider instance**

Export `ruleBasedProvider` as a singleton and a `defaultProvider` alias the routes import, so swapping to an LLM provider is a one-line change.

---

### Task 2: PDF Text Extraction

**Files:**
- Create: `app-next/src/lib/pdf-extract.ts`
- Modify: `app-next/package.json` (add `pdf-parse`)

**Interfaces:**
- Produces: `extractPdfText(buffer: Buffer | ArrayBuffer): Promise<string>`.

- [ ] **Step 1: Add the dependency**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm install pdf-parse
```

If install is blocked, continue: the paste flows do not depend on it, and `extractPdfText` degrades cleanly.

- [ ] **Step 2: Implement extraction behind a dynamic import**

```ts
export class PdfUnavailableError extends Error {}

export async function extractPdfText(input: Buffer | ArrayBuffer): Promise<string> {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  let parse: (data: Buffer) => Promise<{ text: string }>;
  try {
    const mod = (await import("pdf-parse")) as unknown as {
      default: (data: Buffer) => Promise<{ text: string }>;
    };
    parse = mod.default;
  } catch {
    throw new PdfUnavailableError("PDF 解析暂不可用，请粘贴简历文本");
  }
  const result = await parse(buffer);
  return result.text ?? "";
}
```

---

### Task 3: RED Verification For Import Routes And Parsers

**Files:**
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes future `POST` exports from the three `/api/import/*` routes.
- Consumes `parse-data.ts` pure functions directly.
- Produces failing verification proving the routes and parsers are missing.

- [ ] **Step 1: Add an import request helper**

```ts
function importJsonRequest(path: string, body: unknown): Request {
  return new Request(`http://local.test${path}`, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}
```

- [ ] **Step 2: Import the future route modules and parse lib**

```ts
const parseLib = await import("../src/lib/parse-data");
const resumeImport = (await import("../src/app/api/import/resume/route")) as {
  POST?: (request: Request) => Promise<Response>;
};
const jdImport = (await import("../src/app/api/import/jd/route")) as {
  POST?: (request: Request) => Promise<Response>;
};
const interviewImport = (await import("../src/app/api/import/interview/route")) as {
  POST?: (request: Request) => Promise<Response>;
};
```

- [ ] **Step 3: Add parser + merge unit assertions**

Assert on `parseLib.ruleBasedProvider` and merge helpers directly:

- `parseResume` on a sample resume text returns at least one project and expected skill tags.
- `mergeResumePreview` appends projects and de-duplicates skill tags (a tag already present is not duplicated).
- `parseJd` puts the whole text in `job.jd` and produces a `JobInput`-shaped object with `status: "NOT_APPLIED"`.
- `parseInterview` on a sample Q&A text returns questions.
- `mergeReviewPreview` appends records/questions and preserves `improvementPlan`.

- [ ] **Step 4: Add import route success + 400 assertions**

For each route:

- `POST` with valid `{ text }` returns 200 and a `{ preview }` whose shape matches the parser output.
- `POST` with empty/whitespace `{ text: "   " }` returns 400 with a stable Chinese error.
- Resume route: `POST` with `{ text }` (no PDF) still parses text and returns 200.

- [ ] **Step 5: Run the RED verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: FAIL before production code — missing `../src/lib/parse-data` or missing `POST` exports.

---

### Task 4: Import Route Handlers

**Files:**
- Create: `app-next/src/app/api/import/resume/route.ts`
- Create: `app-next/src/app/api/import/jd/route.ts`
- Create: `app-next/src/app/api/import/interview/route.ts`

**Interfaces:**
- Produces: three `POST` handlers returning `{ preview }` or a stable 400.

- [ ] **Step 1: Resume route (multipart PDF or JSON text)**

Handle both content types:
- If `Content-Type` is `multipart/form-data`, read the `file` field, extract text via `extractPdfText`. On `PdfUnavailableError`, return 400 with its message.
- Otherwise parse JSON `{ text }`.
- Reject empty resolved text with 400 `简历内容不能为空`.
- Return `{ preview: defaultProvider.parseResume(text) }`.

- [ ] **Step 2: JD route (JSON text)**

- Parse JSON `{ text }`. Invalid JSON → 400 `请求体不是合法 JSON`.
- Empty text → 400 `JD 内容不能为空`.
- Return `{ preview: defaultProvider.parseJd(text) }`.

- [ ] **Step 3: Interview route (JSON text)**

- Parse JSON `{ text }`. Invalid JSON → 400 `请求体不是合法 JSON`.
- Empty text → 400 `面试记录不能为空`.
- Return `{ preview: defaultProvider.parseInterview(text) }`.

- [ ] **Step 4: Run API verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: PASS for all existing checks plus the new import route and parser checks.

---

### Task 5: Import Workbench UI

**Files:**
- Create: `app-next/src/app/import/page.tsx`
- Create: `app-next/src/app/import/ImportWorkbench.tsx`
- Modify: the sidebar navigation component

**Interfaces:**
- Consumes: `/api/import/*` for previews; `PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review` for append-save.
- Consumes: `getResumeData`, `getReviewData` for merge context.
- Produces: a three-tab import flow with editable previews and confirm-append.

- [ ] **Step 1: Server wrapper page**

`page.tsx` is `force-dynamic`, loads current resume + review data (for append context and to show what will be added to), and passes them to `ImportWorkbench`. Load failures degrade to empty context with a visible error card.

- [ ] **Step 2: Client tabs and parse flow**

Three tabs: `简历` (file upload + textarea), `岗位 JD` (textarea), `面试记录` (textarea). Each tab:
- Input control(s) + a `解析` button that POSTs to the matching import route.
- Renders the returned preview in the existing editor visual style (reuse card/input/table classes), fully editable before confirm.
- A `确认导入` button that merges (client-side, via the merge helpers' logic) and saves through the existing endpoint, then `router.refresh()` and a success message.
- Save/parse errors surface in a danger card, matching existing editors.

- [ ] **Step 3: Confirm-append wiring**

- Resume: `mergeResumePreview(currentResume, editedPreview)` → `PUT /api/resume`.
- JD: edited `JobInput` → `POST /api/jobs`.
- Interview: `mergeReviewPreview(currentReview, editedPreview)` → `PUT /api/workbench/review`.

Reuse the merge helpers from `parse-data.ts` so client and any server use share one implementation.

- [ ] **Step 4: Sidebar entry**

Add an `导入` nav item (lucide `Upload` or `FileUp` icon) linking to `/import`, following the existing `NavLink`/`Link` + `usePathname` pattern.

- [ ] **Step 5: Run build**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/import` and the three `/api/import/*` routes are dynamic (ƒ).

---

### Task 6: Documentation, Planning Files, And Final Verification

**Files:**
- Modify: `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, `progress.md`

- [ ] **Step 1: Update README** — add the import entry to features and note the paste-first / PDF-optional behavior.

- [ ] **Step 2: Update PROJECT_PLAN** — mark the P1 upload-parsing entry as delivered (paste flows + optional PDF), keep LLM/RAG as the next P1.

- [ ] **Step 3: Update task_plan** — move "real resume/JD upload and parsing" to completed (rule-based, provider-swappable), leave LLM/RAG and auth as remaining.

- [ ] **Step 4: Update progress** — dated entry: parsing layer, PDF extraction isolation, RED/GREEN, three import routes, `/import` UI, final verification results.

- [ ] **Step 5: Run final verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

Expected: both pass.

- [ ] **Step 6: Commit** — stage only files from this plan; commit `feat: add import and parsing entry`.

---

## Self-Review

- Spec coverage: covers the P1 upload/parsing entry from `PROJECT_PLAN.md` §9 — resume PDF, JD paste, interview paste, structured preview, user confirmation before write, append semantics.
- Provider seam: `ParseProvider` isolates rule-based parsing so a future LLM provider (next P1) drops in without route/UI change.
- Risk isolation: PDF is the only new dependency and the only path that can degrade; all three paste flows work and are tested independently of it.
- Reuse of verified paths: confirmation saves through `PUT /api/resume`, `POST /api/jobs`, `PUT /api/workbench/review`, all already covered by `verify-api.ts`, so no new persistence logic is introduced.
- File boundaries: parsing/merge are pure functions in `parse-data.ts`; PDF I/O isolated in `pdf-extract.ts`; routes only orchestrate; UI owns preview editing and confirm-append.
