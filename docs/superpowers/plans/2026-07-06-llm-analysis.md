# LLM Analysis Generation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Generate structured AI analysis (keywords, recommendations, citations) for a selected job from persisted resume data, through an `AnalysisProvider` boundary with a real LLM implementation and a rule-based stub fallback. Generation only produces a preview; the user reviews it in the existing `AnalysisEditor` and saves through the already-verified `PUT /api/workbench/analysis`.

**Architecture:** Mirror the import-parsing slice. A new `POST /api/workbench/analysis/generate` route assembles a job + resume context, calls the resolved provider, validates the output with the existing `validateAnalysisInput`, and returns `{ preview, source }` without touching the database. The client loads the preview into the editor draft and enters edit mode so the user confirms before the existing save path persists it. The provider is chosen at request time: a configured `LLM_API_KEY` selects the LLM provider, otherwise the deterministic stub runs so tests and no-key development always work.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma 6, SQLite, native `fetch` against an OpenAI-compatible chat completions endpoint (no new runtime dependency), existing `npm run verify:api` script.

## Global Constraints

- `app-next/` is the active product app.
- Do not add runtime dependencies. Use native `fetch` for the LLM call.
- Keep this slice focused on Analysis generation only: no interview/review generation, no RAG chunk retrieval or `sourceId` binding, no authentication, and no redesign.
- Generation must only produce a preview. Persistence stays on the existing `PUT /api/workbench/analysis` path.
- `LLM_API_KEY` must be read on the server only and must never enter the client bundle.
- When `LLM_API_KEY` is missing, generation must fall back to the deterministic stub provider and never error out for that reason.
- LLM output must pass the existing `validateAnalysisInput` before being returned. Validation failure returns a stable error and never persists.
- `AnalysisKeyword.score` must stay an integer from `0` through `100`, enforced by the existing validator.
- `npm run verify:api` must keep using a temporary SQLite database, must not mutate `app-next/prisma/dev.db`, and must not make real network calls (stub path only).
- Follow test-first implementation: add failing API verification before production code.

---

## File Structure

- Modify `app-next/scripts/verify-api.ts`: add RED/GREEN checks for the stub provider and the generate route.
- Create `app-next/src/lib/llm-client.ts`: env-driven OpenAI-compatible chat client and `hasLlmKey()`.
- Create `app-next/src/lib/analysis-generate.ts`: `AnalysisProvider` interface, LLM and stub providers, provider resolution, and job+resume input assembly.
- Create `app-next/src/app/api/workbench/analysis/generate/route.ts`: `POST /api/workbench/analysis/generate`.
- Modify `app-next/src/app/analysis/AnalysisEditor.tsx`: add the job picker and "AI 生成" entry that loads a preview into the draft.
- Modify `app-next/.env`: document `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` (commented, no real values).
- Modify `README.md`, `PROJECT_PLAN.md`, `task_plan.md`, and `progress.md` after implementation and verification.

---

### Task 1: RED Verification For Stub Provider And Generate Route

**Files:**
- Modify: `app-next/scripts/verify-api.ts`

**Interfaces:**
- Consumes future `stubAnalysisProvider` and `buildAnalysisInput` from `../src/lib/analysis-generate`.
- Consumes future `POST(request: Request): Promise<Response>` from `../src/app/api/workbench/analysis/generate/route`.
- Produces failing verification that proves the generation layer is missing.

- [ ] **Step 1: Import the future generate module and route**

Next to the existing workbench write-route imports, add:

```ts
const analysisGenerate = (await import("../src/app/api/workbench/analysis/generate/route")) as {
  POST?: (request: Request) => Promise<Response>;
};
```

Import the generation lib inside the assertion block (matching how `parse-data` is imported):

```ts
const analysisGen = await import("../src/lib/analysis-generate");
```

- [ ] **Step 2: Add a generate request helper**

Next to `importJsonRequest`:

```ts
function generateJsonRequest(body: unknown): Request {
  return new Request("http://local.test/api/workbench/analysis/generate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}
```

- [ ] **Step 3: Add stub provider unit assertions**

After the import-parsing assertions, seed a job + resume (resume seed already runs earlier) and assert the stub is deterministic and valid:

```ts
// Stub analysis generation is deterministic and needs no network/key.
const stubInput = {
  job: {
    title: "AI 产品实习生",
    company: "云端智能",
    city: "上海",
    jd: "负责 RAG 证据链设计，需要 TypeScript、Next.js、Prisma 经验。",
  },
  resume: {
    skillTags: ["TypeScript", "Next.js", "Go"],
    projectExperiences: [
      { title: "AI 求职助手", detail: "用 Next.js 和 Prisma 打通持久化。", tags: ["Next.js", "Prisma"] },
    ],
  },
};

const stubResult = analysisGen.stubAnalysisProvider.generate(stubInput);
assert(stubResult.keywords.length > 0, "stub generation should produce keywords");
assert(
  stubResult.keywords.every((k) => Number.isInteger(k.score) && k.score >= 0 && k.score <= 100),
  "stub keyword scores must be integers within 0-100",
);
assert(stubResult.citations.length > 0, "stub generation should cite resume evidence");

const { validateAnalysisInput } = await import("../src/lib/workbench-data");
const stubValidation = validateAnalysisInput(stubResult);
assert(stubValidation.ok, "stub generation output should pass validateAnalysisInput");
log("stubAnalysisProvider produces deterministic, valid analysis");
```

- [ ] **Step 4: Add generate route assertions (stub path)**

Seed a job via `collection.POST` (reuse the existing job create helper), capture its id, then:

```ts
assert(typeof analysisGenerate.POST === "function", "POST /api/workbench/analysis/generate should be implemented");

const missingJob = await analysisGenerate.POST(generateJsonRequest({}));
assertEqual(missingJob.status, 400, "generate without jobId should return 400");

const unknownJob = await analysisGenerate.POST(generateJsonRequest({ jobId: "does-not-exist" }));
assertEqual(unknownJob.status, 400, "generate with unknown jobId should return 400");

const generateResponse = await analysisGenerate.POST(generateJsonRequest({ jobId: createdAnalysisJobId }));
assertEqual(generateResponse.status, 200, "generate with valid jobId should return 200");
const generateBody = await readJson(generateResponse);
assertEqual(generateBody.source, "stub", "no-key environment should use the stub provider");
const generatedPreview = generateBody.preview as JsonObject;
assert(
  (generatedPreview.keywords as JsonObject[]).length > 0,
  "generate preview should include keywords",
);
assert(
  validateAnalysisInput(generatedPreview).ok,
  "generate preview should pass validateAnalysisInput",
);
log("POST /api/workbench/analysis/generate returns a valid stub preview without persisting");
```

Also assert the generate route did NOT write to the database, by reading `GET /api/workbench` afterward and confirming analysis keywords are still whatever they were before generation (the generate route must not persist).

- [ ] **Step 5: Run the RED verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: FAIL on the missing `../src/app/api/workbench/analysis/generate/route` module (or missing `../src/lib/analysis-generate`).

---

### Task 2: LLM Client And Analysis Generation Layer

**Files:**
- Create: `app-next/src/lib/llm-client.ts`
- Create: `app-next/src/lib/analysis-generate.ts`

**Interfaces:**
- Produces: `hasLlmKey(): boolean`, `chatJson(messages, opts): Promise<unknown>` in `llm-client.ts`.
- Produces: `AnalysisProvider`, `stubAnalysisProvider`, `llmAnalysisProvider`, `resolveAnalysisProvider()`, `buildAnalysisInput(jobId)`, and the `AnalysisGenerateInput` type in `analysis-generate.ts`.

- [ ] **Step 1: LLM client (server-only, native fetch)**

Create `app-next/src/lib/llm-client.ts`:

```ts
// Server-only OpenAI-compatible chat client. Reads config from env; the key
// never reaches the client bundle. No SDK dependency — native fetch only.

const API_KEY = process.env.LLM_API_KEY ?? "";
const BASE_URL = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
const MODEL = process.env.LLM_MODEL ?? "gpt-4o-mini";

export function hasLlmKey(): boolean {
  return API_KEY.trim().length > 0;
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

// Calls chat/completions with JSON response format and returns parsed JSON.
// Throws on network failure, non-2xx, or unparseable content.
export async function chatJson(
  messages: ChatMessage[],
  { signal }: { signal?: AbortSignal } = {},
): Promise<unknown> {
  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      response_format: { type: "json_object" },
      temperature: 0.2,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(`LLM 请求失败：${response.status}`);
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("LLM 返回内容为空");
  }

  return JSON.parse(content);
}
```

- [ ] **Step 2: Analysis input assembly**

Create `app-next/src/lib/analysis-generate.ts` starting with input assembly that reuses `getResumeData` and reads the job via Prisma:

```ts
import { prisma } from "@/lib/prisma";
import { getResumeData } from "@/lib/resume-data";
import { rowToJob, type JobRow } from "@/lib/job-serialize";
import type { AnalysisData } from "@/lib/workbench-data";
import { chatJson, hasLlmKey } from "@/lib/llm-client";

export interface AnalysisGenerateInput {
  job: { title: string; company: string; city: string; jd: string };
  resume: {
    skillTags: string[];
    projectExperiences: { title: string; detail: string; tags: string[] }[];
  };
}

// Returns null when the job does not exist so the route can return 400.
export async function buildAnalysisInput(jobId: string): Promise<AnalysisGenerateInput | null> {
  const row = await prisma.job.findUnique({ where: { id: jobId } });
  if (!row) return null;
  const job = rowToJob(row as unknown as JobRow);
  const resume = await getResumeData();
  return {
    job: { title: job.title, company: job.company, city: job.city, jd: job.jd },
    resume: {
      skillTags: resume.skillTags,
      projectExperiences: resume.projectExperiences.map((p) => ({
        title: p.title,
        detail: p.detail,
        tags: p.tags,
      })),
    },
  };
}
```

- [ ] **Step 3: Provider interface and stub**

The stub must be deterministic and produce valid `AnalysisData`. Heuristic: tokenize the JD, intersect with resume skill tags to score keyword coverage; recommend filling gaps for JD terms not covered by the resume; cite the resume project whose tags best overlap the JD.

```ts
export interface AnalysisProvider {
  generate(input: AnalysisGenerateInput): AnalysisData | Promise<AnalysisData>;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9一-龥+#.]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length > 1);
}

export const stubAnalysisProvider: AnalysisProvider = {
  generate(input) {
    const jdTokens = new Set(tokenize(input.job.jd));
    const skills = input.resume.skillTags;
    const skillSet = new Set(skills.map((s) => s.toLowerCase()));

    // Keyword coverage: JD-mentioned skills score high; resume-only skills mid.
    const jdSkills = skills.filter((s) => jdTokens.has(s.toLowerCase()));
    const keywords = skills.slice(0, 6).map((label) => {
      const covered = jdTokens.has(label.toLowerCase());
      return {
        label,
        weight: covered ? "核心" : "补充",
        score: covered ? 90 : 60,
      };
    });
    if (keywords.length === 0) {
      keywords.push({ label: input.job.title || "岗位匹配", weight: "核心", score: 50 });
    }

    // Recommendations: JD tokens that look like skills but are not in the resume.
    const missing = [...jdTokens]
      .filter((t) => /^[a-z0-9+#.]+$/i.test(t) && t.length > 1 && !skillSet.has(t))
      .slice(0, 3);
    const recommendations = missing.length
      ? missing.map((t) => `补充与「${t}」相关的项目经历或技能证据，提升岗位匹配度。`)
      : ["结合岗位描述，用量化结果强化最相关的项目经历。"];

    // Citations: resume projects whose tags overlap the JD.
    const citations = input.resume.projectExperiences.slice(0, 2).map((p) => ({
      source: `项目经历 · ${p.title}`,
      quote: p.detail,
      reason: p.tags.some((tag) => jdTokens.has(tag.toLowerCase()))
        ? "项目标签与岗位描述直接相关"
        : "项目经历可作为待验证的补充证据",
    }));
    if (citations.length === 0) {
      citations.push({
        source: "简历",
        quote: "暂无可引用的项目经历。",
        reason: "缺少可追溯证据，建议先补充项目经历。",
      });
    }

    void jdSkills;
    return { keywords, recommendations, citations };
  },
};
```

- [ ] **Step 4: LLM provider and resolution**

The LLM provider builds a strict JSON instruction and reuses the validator at the route layer. Keep the prompt in Chinese to match the product.

```ts
const SYSTEM_PROMPT = `你是求职分析助手。根据岗位描述和候选人简历，输出 JSON：
{"keywords":[{"label":string,"weight":string,"score":0-100整数}],
"recommendations":[string],
"citations":[{"source":string,"quote":string,"reason":string}]}
citations 只能引用简历中真实出现的项目或技能，不得编造。只返回 JSON。`;

export const llmAnalysisProvider: AnalysisProvider = {
  async generate(input) {
    const parsed = (await chatJson([
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify(input) },
    ])) as AnalysisData;
    return parsed;
  },
};

export function resolveAnalysisProvider(): { provider: AnalysisProvider; source: "llm" | "stub" } {
  return hasLlmKey()
    ? { provider: llmAnalysisProvider, source: "llm" }
    : { provider: stubAnalysisProvider, source: "stub" };
}
```

---

### Task 3: Generate Route

**Files:**
- Create: `app-next/src/app/api/workbench/analysis/generate/route.ts`

**Interfaces:**
- Consumes: `buildAnalysisInput`, `resolveAnalysisProvider` from `@/lib/analysis-generate`; `validateAnalysisInput` from `@/lib/workbench-data`.
- Produces: `POST` returning `{ preview: AnalysisData, source: "llm" | "stub" }` without persisting.

- [ ] **Step 1: Create the route**

```ts
import { NextResponse } from "next/server";
import { buildAnalysisInput, resolveAnalysisProvider } from "@/lib/analysis-generate";
import { validateAnalysisInput } from "@/lib/workbench-data";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { jobId?: unknown };
  try {
    body = (await request.json()) as { jobId?: unknown };
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  if (!jobId) {
    return NextResponse.json({ error: "请先选择一个岗位" }, { status: 400 });
  }

  const input = await buildAnalysisInput(jobId);
  if (!input) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 400 });
  }

  const { provider, source } = resolveAnalysisProvider();

  let generated;
  try {
    generated = await provider.generate(input);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 生成失败" },
      { status: 502 },
    );
  }

  // Validate model output before returning; never persist here.
  const result = validateAnalysisInput(generated);
  if (!result.ok || !result.data) {
    return NextResponse.json(
      { error: `AI 返回内容不合法：${result.errors.join("；")}` },
      { status: 502 },
    );
  }

  return NextResponse.json({ preview: result.data, source });
}
```

- [ ] **Step 2: Run API verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
```

Expected: PASS for all existing checks plus the new stub-provider and generate-route checks.

---

### Task 4: Analysis Editor Generation Entry

**Files:**
- Modify: `app-next/src/app/analysis/AnalysisEditor.tsx`

**Interfaces:**
- Consumes: `GET /api/jobs`, `POST /api/workbench/analysis/generate`.
- Produces: an "AI 生成" control that loads the preview into the existing draft and enters edit mode for user review.

- [ ] **Step 1: Add job list + generation state**

Inside `AnalysisEditor`, add state for the job list, selected job id, generating flag, generation error, and a stub-source notice. Fetch jobs on mount:

```tsx
const [jobs, setJobs] = useState<{ id: string; title: string; company: string }[]>([]);
const [selectedJobId, setSelectedJobId] = useState("");
const [generating, setGenerating] = useState(false);
const [generateError, setGenerateError] = useState<string | null>(null);
const [generateNotice, setGenerateNotice] = useState<string | null>(null);

useEffect(() => {
  let active = true;
  fetch("/api/jobs")
    .then((r) => r.json())
    .then((data: { jobs?: { id: string; title: string; company: string }[] }) => {
      if (active) setJobs(data.jobs ?? []);
    })
    .catch(() => {});
  return () => {
    active = false;
  };
}, []);
```

- [ ] **Step 2: Add the generate handler**

```tsx
async function generateAnalysis() {
  if (!selectedJobId) {
    setGenerateError("请先选择一个岗位");
    return;
  }
  setGenerateError(null);
  setGenerateNotice(null);
  setGenerating(true);
  try {
    const response = await fetch("/api/workbench/analysis/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId: selectedJobId }),
    });
    const body = (await response.json().catch(() => null)) as
      | { preview?: AnalysisData; source?: string; error?: string }
      | null;
    if (!response.ok || !body?.preview) {
      throw new Error(body?.error ?? "AI 生成失败");
    }
    // Load into the draft and enter edit mode so the user confirms before save.
    setDraft(createDraft(body.preview));
    setEditing(true);
    setSaveError(null);
    if (body.source === "stub") {
      setGenerateNotice("当前未配置模型，已用示例规则生成，请审阅后再保存。");
    }
  } catch (error) {
    setGenerateError(error instanceof Error ? error.message : "AI 生成失败");
  } finally {
    setGenerating(false);
  }
}
```

- [ ] **Step 3: Render the generation control**

In the report header, when NOT editing, add a job `<select>` and an "AI 生成" button next to "编辑". Show `generateError` and `generateNotice` near `saveError`. Use existing button styles; add a `Sparkles` or `Wand2` lucide icon and a `Loader2` spinner while generating. The select options come from `jobs` (`title` — `company`).

- [ ] **Step 4: Run build**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run build
```

Expected: PASS. `/analysis` remains dynamic.

---

### Task 5: Env Example, Documentation, And Final Verification

**Files:**
- Modify: `app-next/.env`
- Modify: `README.md`
- Modify: `PROJECT_PLAN.md`
- Modify: `task_plan.md`
- Modify: `progress.md`

- [ ] **Step 1: Document env vars**

Append to `app-next/.env` (commented, no real secrets):

```
# Optional LLM config for AI analysis generation. When LLM_API_KEY is empty the
# app falls back to a deterministic stub generator, so the feature works offline.
# LLM_API_KEY=""
# LLM_BASE_URL="https://api.openai.com/v1"
# LLM_MODEL="gpt-4o-mini"
```

- [ ] **Step 2: Update README**

Add an AI analysis generation line to current status; note the stub fallback and that the key is server-only.

- [ ] **Step 3: Update PROJECT_PLAN**

Mark the P1 "LLM 结构化生成" row as partially complete (Analysis only); note interview/review generation and RAG evidence remain. Add a completed entry.

- [ ] **Step 4: Update task_plan**

Move the analysis-generation portion into completed; keep interview/review generation, RAG, auth, and multi-user isolation as remaining work. Add decisions: provider boundary, stub fallback, server-only key, preview-not-persist, weak-evidence citations pending RAG.

- [ ] **Step 5: Update progress**

Append a dated entry recording the RED check, the client + generation layer, the generate route, the editor entry, and final verification results.

- [ ] **Step 6: Run final verification**

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

Expected: both pass. API verification uses the stub path only (no network).

- [ ] **Step 7: Commit**

Stage only this slice's files and commit:

```
git commit -m "feat: add LLM analysis generation"
```

---

## Self-Review

- Spec coverage: Covers the P1 "LLM 结构化生成" requirement scoped to Analysis: a provider boundary, a real LLM implementation, a deterministic stub fallback, server-only key handling, output validation, preview-not-persist, and docs. Excludes interview/review generation, RAG chunk retrieval + `sourceId` binding, auth, and multi-user isolation by design.
- File boundaries: `llm-client.ts` owns the transport; `analysis-generate.ts` owns providers + input assembly; the route owns request handling + validation + no-persist; the editor owns the review-before-save UX; persistence stays on the existing `PUT /api/workbench/analysis`.
- Verification path: Task 1 creates RED checks against the stub path (no network); Task 2-3 make them pass; Task 4 runs build; Task 5 runs final verification and commits.
- Safety: The API key is read only in server modules and never returned to the client. The generate route never persists, and invalid model output returns 502 without overwriting saved analysis. Citations this slice are model-generated "weak evidence"; true RAG `sourceId` binding is a later P2 slice.