# 计划：生成扩展（面试题 / 复盘）+ RAG 证据检索

日期：2026-07-07
状态：待批准

本计划分两个切片，各自 = 一次提交，沿用现有 provider 边界 + stub 降级 + 只生成预览不写库 + `verify:api` RED/GREEN 的节奏。

- 切片 A：把 LLM 结构化生成从「分析」扩展到「面试题」和「复盘」。
- 切片 B：RAG 证据检索——新建 `EvidenceChunk` 表，给 AI 引用绑定可追溯的 `sourceId`，替换现在模型/规则自己编的弱证据。

两个切片顺序执行：先 A 后 B。B 依赖 A 建好的三条生成链路（分析已有、面试/复盘由 A 补齐），最终让三种生成都产出带 `sourceId` 的强证据。

---

## 切片 A：面试题 / 复盘生成

### A. 目标

复用 `analysis-generate.ts` 的架构，新增两条生成链路：

- `POST /api/workbench/interview/generate`：基于选中岗位 JD + 简历，生成 `InterviewData`（即将面试保持空、只生成 `questions` + `focusItems`）预览。
- `POST /api/workbench/review/generate`：基于选中岗位 + 复盘上下文，生成 `ReviewData`（`records` 保持空、只生成 `questions` + `improvementPlan`）预览。

生成只产出预览，用户在既有 editor 里审阅后走已验证的 `PUT /api/workbench/interview` / `PUT /api/workbench/review` 落库。无 `LLM_API_KEY` 时降级到确定性 stub。

### A. 架构

新增 `src/lib/interview-generate.ts` 和 `src/lib/review-generate.ts`，各自导出：

- `<X>Provider` 接口、`stub<X>Provider`（确定性规则）、`llm<X>Provider`（真实 LLM，输出经既有 `validate<X>Input` 校验）、`resolve<X>Provider()`、`build<X>Input(jobId)`、`generate<X>(jobId)`。
- 复用 `llm-client.ts` 的 `chatJson` / `hasLlmKey`，复用 `workbench-data.ts` 的 `validateInterviewInput` / `validateReviewInput`。

三个生成模块（analysis / interview / review）结构完全对称。为避免三份重复的 provider 解析样板，抽一个 `src/lib/generation.ts` 放共享的小工具（`tokenize`、`clampScore`、`resolveProvider(source, llm, stub)` 泛型解析器）；`analysis-generate.ts` 顺带改用它，保持一处真源。这属于 A 切片内的小重构，不改变 analysis 对外行为，`verify:api` 现有断言保证不回归。

### A. 生成范围与理由

- 面试生成只产出 `questions`（题目/主题/难度）和 `focusItems`（复习重点），`upcomingInterviews` 是用户日程、不该由 AI 编造，保持空数组。
- 复盘生成只产出 `questions`（问题回顾）和 `improvementPlan`（改进计划），`records` 是用户真实面试记录、不该编造，保持空数组。
- 生成后灌进 draft 进入编辑态，与 analysis 的既有交互一致：空的部分（即将面试 / 面试记录）用户自己填，生成的部分供审阅。

### A. Stub 规则（确定性、无网络）

- 面试 stub：对 JD 分词，取与简历技能标签/项目标签的交集作为高频考点，为每个考点生成一道题目（`topic` = 命中的技能，`level` 按覆盖度定「基础/中高」），`focusItems` 取未覆盖的 JD 关键词提示补强。至少产出 1 题兜底。
- 复盘 stub：基于岗位 JD 关键词生成通用问题回顾（`topic` = 关键词，`question` = 追问模板），`improvementPlan` 从「JD 要求 vs 简历技能」的缺口生成改进项（`title` = 缺口技能，`detail` = 补强建议，`status` = 「待开始」）。至少产出 1 项兜底。

### A. 路由

两个新 route 完全对称于 `analysis/generate/route.ts`：

- 400：请求体非 JSON / 缺 `jobId` / 岗位不存在。
- 502：生成失败或 LLM 输出未通过 `validate<X>Input`。
- 200：`{ preview, source }`，不写库。
- `export const dynamic = "force-dynamic"`。

### A. 前端入口

- `InterviewEditor.tsx`：在「即将面试」卡片头（非编辑态）加岗位下拉 + 「AI 生成」按钮，成功后 `setDraft(createDraft(preview))` + `setEditing(true)`，stub 来源显示提示。生成的题目/重点会覆盖 draft 里对应部分（与 analysis 一致——生成是替换预览，不是追加）。
- `ReviewEditor.tsx`：同样在头部（非编辑态）加岗位下拉 + 「AI 生成」按钮。
- 两个 editor 各自补 `jobs` / `selectedJobId` / `generating` / `generateError` / `generateNotice` 状态和 `useEffect` 拉 `/api/jobs`，与 `AnalysisEditor` 一致。

### A. 验证（RED/GREEN）

先在 `scripts/verify-api.ts` 加断言（RED）：

- interview/review stub 确定性 + 通过 `validate<X>Input`。
- 两个 generate route：缺 jobId → 400、未知 jobId → 400、有效 jobId → 200 且 `source==="stub"`、预览通过校验、生成前后 `GET /api/workbench` 对应模块未变（不写库）。

再实现让其 GREEN。全程走 stub，无网络。

### A. 文件清单

- 新建 `app-next/src/lib/generation.ts`（共享工具）。
- 新建 `app-next/src/lib/interview-generate.ts`、`app-next/src/lib/review-generate.ts`。
- 新建 `app-next/src/app/api/workbench/interview/generate/route.ts`、`app-next/src/app/api/workbench/review/generate/route.ts`。
- 改 `app-next/src/lib/analysis-generate.ts`（改用共享工具，行为不变）。
- 改 `app-next/src/app/interview/InterviewEditor.tsx`、`app-next/src/app/review/ReviewEditor.tsx`（生成入口）。
- 改 `app-next/scripts/verify-api.ts`（新增断言）。
- 改 `README.md`、`PROJECT_PLAN.md`、`task_plan.md`、`progress.md`。

### A. 验证命令

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

预期：两个新 route 与 `/interview`、`/review` 在构建输出中为动态；`verify:api` 全绿走 stub 路径无网络。

### A. 提交

```
feat: extend generation to interview and review
```

---

## 切片 B：RAG 证据检索（EvidenceChunk + sourceId 绑定）

### B. 问题

现在三种生成的 `citations`（analysis）/ 引用文本都是模型或 stub 直接编出来的字符串，`source` 只是 `"项目经历 · X"` 这样的标签，无法追溯到具体的数据行。目标是建立一个证据片段库，让生成时的引用命中真实片段并带上 `sourceId`，页面能点回来源；命中不到的建议降级为「待验证」，不进入强证据区。

### B. 数据模型

新建 `EvidenceChunk` 表（迁移 `20260707xxxxxx_add_evidence_chunks`）：

```prisma
model EvidenceChunk {
  id         String   @id @default(cuid())
  sourceType String   // "resume_project" | "skill" | "jd" | "review"
  sourceId   String   // 关联源行 id；聚合类（如 skillTags）用合成 id
  sourceRef  String   // 人类可读来源标签，如 "项目经历 · AI 求职助手"
  content    String   // 片段正文（被检索、被引用的原文）
  keywords   String   @default("[]") // JSON 字符串，预抽取的小写关键词，加速检索
  jobId      String?  // JD 片段绑定到具体岗位；其余为 null（全局）
  sortOrder  Int      @default(0)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt

  @@index([jobId])
  @@index([sourceType])
}
```

理由：
- `sourceType` + `sourceId` 是可追溯锚点；`sourceRef` 给页面直接展示，避免再 join。
- `keywords` 预存为 JSON 字符串（沿用项目里 SQLite 存数组的既有约定），检索时解析。
- `jobId` 让 JD 片段按岗位隔离，简历/复盘片段为全局（`null`）。

### B. 索引构建

新建 `src/lib/evidence-index.ts`：

- `rebuildEvidenceIndex(opts?)`：清空并从当前 DB 重建全局片段——
  - 简历项目经历 → 每条一个 chunk（`sourceType="resume_project"`, `sourceId=project.id`, `content=detail`, `keywords` 从 title+detail+tags 抽取）。
  - 技能标签 → 合并为一个 chunk 或每个一条（选每个一条，`sourceType="skill"`, `sourceId=skillTag.id`）。
  - 复盘记录/问题 → chunk（`sourceType="review"`）。
- `indexJobJd(jobId)`：把某岗位 JD 按段落切成 chunk（`sourceType="jd"`, `jobId=该岗位`）。生成时按需调用，保证 JD 片段最新。

> 注意：`resume-data.ts` / `workbench-data.ts` 现有的行没有对外暴露 `id`（`getResumeData` 只返回业务字段）。索引构建直接用 `prisma` 读原始行拿 `id`，不改现有只读接口的返回形状。

- 检索 `retrieveEvidence(query, { jobId, limit })`：对 query 分词，与每个 chunk 的 `keywords` 做重叠打分（命中数 + 轻量长度归一），返回 top-N `{ chunk, score }`。纯关键词检索，无向量库（与计划书 8.3「初期先关键词检索」一致）。

### B. 生成层接入

改造三个 `*-generate.ts` 的 provider，在产出引用/建议后做「证据绑定」：

- analysis 的 `citations`：对每条候选引用的文本，用 `retrieveEvidence` 找最佳 chunk。命中（score ≥ 阈值）→ 用真实 chunk 的 `content` 作 `quote`、`sourceRef` 作 `source`，并附 `sourceId` / `sourceType`。命中不到 → 标记为「待验证」，不作为强证据。
- interview/review 生成的题目/建议同理，可选地附带命中的证据来源。

为承载 `sourceId`，扩展类型：给 `AnalysisCitation` 增加可选 `sourceId?: string` / `sourceType?: string`（可选字段，向后兼容既有数据与 `validateAnalysisInput`——校验器忽略未知字段，需确认并在校验器里透传这两个可选字段）。

### B. 校验与降级

- `validateAnalysisInput` 增加对可选 `sourceId` / `sourceType` 的透传（存在则必须是字符串，不存在则忽略），保证带证据的引用能存进 `AnalysisCitation`（需给该表加 `sourceId` / `sourceType` 列，同一迁移里做）。
- 无命中证据的建议：`source` 标为「待验证」，页面上 `EvidenceMap` / 引用卡区分强证据（有 `sourceId`）与待验证（无）。这满足计划书验收「没有来源的建议只能标为待验证，不能伪装成证据」。

### B. 前端

- `AnalysisEditor` 引用卡：有 `sourceId` 的显示「可追溯」标记（如 Badge），无的显示「待验证」。只读态区分展示即可，编辑态维持现有字段。
- `EvidenceMap`：如时间允许，用真实命中的来源类型点亮节点；否则本切片保持现状，仅在引用卡体现可追溯性（避免切片膨胀）。

### B. 路由 / 触发时机

- 索引重建：加 `POST /api/evidence/reindex`（触发 `rebuildEvidenceIndex`），并在生成 route 里对目标岗位 `indexJobJd(jobId)` 惰性建 JD 片段。是否加独立 reindex route 还是只在生成时惰性构建，取决于是否想让用户手动重建——默认两者都留：生成时惰性 + 一个手动 reindex route 兜底。
- 种子：`seed-data.ts` 增加 `seedEvidenceIndex`（seed 完简历/岗位后重建一次），并入 `seedAll`。

### B. 验证（RED/GREEN）

`scripts/verify-api.ts` 新增（RED 先行）：

- 索引重建后 `EvidenceChunk` 行数 > 0，且每条有非空 `sourceId` + `sourceType`。
- `retrieveEvidence` 对一个已知 query（如某项目标签）返回命中，且 top1 的 `sourceId` 指向正确的源行。
- analysis 生成（stub 路径）：命中证据的 citation 带 `sourceId` 且该 id 在 `EvidenceChunk` 中存在（无孤儿引用——对应计划书验收）；无命中的标为「待验证」。
- 校验器透传：带 `sourceId` 的 citation 经 `PUT /api/workbench/analysis` 存取后 `sourceId` 保持一致。

再实现让其 GREEN。全程 stub，无网络。

### B. 文件清单

- 改 `app-next/prisma/schema.prisma`（加 `EvidenceChunk`、给 `AnalysisCitation` 加 `sourceId`/`sourceType`）+ 新迁移。
- 新建 `app-next/src/lib/evidence-index.ts`。
- 改 `app-next/src/lib/analysis-generate.ts` / `interview-generate.ts` / `review-generate.ts`（证据绑定）。
- 改 `app-next/src/lib/workbench-data.ts`（`validateAnalysisInput` 透传 + `saveAnalysisData`/`getAnalysisData` 带 `sourceId`/`sourceType`）。
- 改 `app-next/src/types.ts`（`AnalysisCitation` 可选字段）。
- 新建 `app-next/src/app/api/evidence/reindex/route.ts`。
- 改 `app-next/src/app/analysis/AnalysisEditor.tsx`（可追溯/待验证标记）。
- 改 `app-next/prisma/seed-data.ts`（`seedEvidenceIndex`）。
- 改 `app-next/scripts/verify-api.ts`（新增断言）。
- 改 `README.md`、`PROJECT_PLAN.md`、`task_plan.md`、`progress.md`。
- 应用迁移 + 重新 seed dev.db。

### B. 验证命令

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
npm run db:migrate
npm run db:seed
```

### B. 提交

```
feat: add RAG evidence retrieval with traceable sourceId
```

---

## 全局约束（两切片通用）

- `app-next/` 是主应用。不加运行时依赖，LLM 走原生 fetch。
- `LLM_API_KEY` 仅服务端读；无 key 时走 stub，绝不因此报错。
- 生成只产预览，落库仍走既有 `PUT /api/workbench/*`。
- `verify:api` 用临时 SQLite，不碰 `dev.db`，不打真实网络。
- 测试先行：先加失败断言，再实现。
- 每个切片单独提交。
