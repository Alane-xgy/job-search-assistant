# 项目计划书：AI 实习求职助手

日期：2026-07-06
状态：Phase 1 原型、Phase 2 Vite React 迁移、Phase 3B Next.js 地基、Job CRUD 持久化、Resume 可编辑持久化、Workbench 可编辑持久化均已完成。

## 1. 产品定位

面向学生 / 应届求职者的 AI 求职工作台，把「投递管理 + 简历/JD 分析 + 面试准备 + 复盘」整合到一个界面。核心差异点是用 RAG 证据卡片解释每条 AI 建议的来源，而不是聊天式黑箱输出。

## 2. 目标用户与场景

- 同时投递多个岗位、需要追踪各岗位状态的求职者。
- 需要针对不同岗位定制简历、量化匹配度的人。
- 面试前需要快速生成针对性题目、面试后需要结构化复盘的人。

## 3. 核心功能模块

| 模块 | 路由 | 内容 | 数据状态 |
|---|---|---|---|
| 岗位追踪 | `/` | 投递概览、状态管道、岗位列表、搜索、状态筛选、岗位详情 | `Job` 已通过 Prisma + SQLite 持久化，支持 CRUD |
| 简历库 | `/resume` | 简历版本、项目经历、技能标签、可被 RAG 引用的经历证据 | `ResumeVersion / ProjectExperience / SkillTag` 已落库，支持 `GET /api/resume` 和 `PUT /api/resume` |
| AI 分析 | `/analysis` | 岗位匹配报告、关键词权重、简历优化建议、可追溯引用来源 | 已通过 `GET /api/workbench` + `PUT /api/workbench/analysis` 可编辑持久化；`POST /api/workbench/analysis/generate` 基于选中岗位 + 简历生成结构化预览，引用经 RAG 检索绑定 `sourceId`（命中不到标「待验证」），用户审阅后经现有 PUT 落库 |
| 面试准备 | `/interview` | 即将面试、AI 面试题、复习重点 | 已通过 `GET /api/workbench` + `PUT /api/workbench/interview` 可编辑持久化；`POST /api/workbench/interview/generate` 基于选中岗位 + 简历生成题目 + 复习重点预览，用户审阅后经现有 PUT 落库 |
| 复盘 | `/review` | 面试记录、问题回顾、改进计划 | 已通过 `GET /api/workbench` + `PUT /api/workbench/review` 可编辑持久化；`POST /api/workbench/review/generate` 基于选中岗位 + 简历生成问题回顾 + 改进计划预览，用户审阅后经现有 PUT 落库 |
| 上传解析 | `/import` | 简历 PDF/文本、JD 文本、面试记录文本的解析预览与追加 | `POST /api/import/resume`、`POST /api/import/jd`、`POST /api/import/interview` 规则解析生成预览，确认后经现有写入端点追加 |
| RAG 证据检索 | （后端） | 简历/技能/复盘/JD 片段索引，AI 引用绑定可追溯 `sourceId` | `EvidenceChunk` 表 + `POST /api/evidence/reindex` 重建索引；分析生成时关键词检索命中真实片段并绑 `sourceId`，未命中标「待验证」。纯关键词重叠，无向量库 |

右侧 InsightPanel 随当前页面和选中岗位派生 AI 洞察。

## 4. 技术现状

- 当前主应用：`app-next/`。
- 栈：Next.js 15 App Router + React 19 + TypeScript + Tailwind + shadcn/ui 风格组件 + Prisma 6 + SQLite。
- API：`/api/jobs` 支持 GET/POST；`/api/jobs/[id]` 支持 GET/PATCH/DELETE；`/api/resume` 支持 GET/PUT；`/api/workbench` 支持 Analysis/Interview/Review 聚合读取；`/api/workbench/analysis`、`/api/workbench/interview`、`/api/workbench/review` 各支持 PUT 分模块保存；`/api/import/resume`、`/api/import/jd`、`/api/import/interview` 各支持 POST，把上传/粘贴文本规则解析成结构化预览（只返回预览，不写库）；`/api/workbench/analysis/generate` 支持 POST，基于岗位 JD + 简历生成 AI 分析预览（只返回预览，不写库）。
- 数据：`Job`、Resume 三表、Workbench 九表均已落库。SQLite 中复合字段以 JSON 字符串保存，由 `src/lib/job-serialize.ts`、`src/lib/resume-data.ts`、`src/lib/workbench-data.ts` 统一转换。解析层在 `src/lib/parse-data.ts`（`ParseProvider` 接口 + 规则实现 + 追加合并纯函数），PDF 文本提取在 `src/lib/pdf-extract.ts`（动态 import 隔离可选依赖 `pdf-parse`）。AI 分析生成层在 `src/lib/analysis-generate.ts`（`AnalysisProvider` 接口 + 真实 LLM 实现 + 确定性规则桩 + provider 解析 + 岗位/简历输入组装），LLM 传输在 `src/lib/llm-client.ts`（原生 fetch 调 OpenAI 兼容端点，无 SDK 依赖，`LLM_API_KEY` 仅服务端读取）。
- 验证：`npm run verify:api` 使用临时 SQLite 数据库覆盖 Job、Resume、Workbench API 行为；`npm run build` 做生产构建与类型检查。
- 参考版本：根目录静态原型和 `web/` Vite React 版本保留为历史参考。

## 5. 已完成

- [x] Phase 1：静态 HTML/CSS/JS 高保真原型，5 个可点击页面 + 真实中文演示数据。
- [x] Phase 2：迁移到 Vite React + shadcn/ui，构建与验收通过。
- [x] Phase 3B 地基：迁移到 Next.js App Router，为后端 API、数据持久化和真实 AI 能力打基础。
- [x] Phase 3B Job 持久化：Prisma + SQLite 建库，Job CRUD API，前端 Dashboard 接 API。
- [x] Phase 3B 收口：新增 `npm run verify:api`，用隔离临时 SQLite 数据库验证 Job API 成功路径和核心错误路径。
- [x] Resume 可编辑持久化：简历版本、项目经历、技能标签落库，`GET /api/resume` / `PUT /api/resume` 打通，`/resume` 支持编辑保存。
- [x] Workbench 只读持久化：Analysis / Interview / Review 九张表落库，`GET /api/workbench` 打通，三页按请求动态读库。
- [x] Workbench 可编辑持久化：新增 `PUT /api/workbench/analysis`、`PUT /api/workbench/interview`、`PUT /api/workbench/review` 分模块事务保存，校验非法 payload 返回 400，三页拆成服务端数据壳 + 客户端编辑器，支持编辑/取消/保存、行增删和 `router.refresh()`。
- [x] 上传解析入口：`/import` 页支持简历 PDF 上传 / 简历文本、JD 文本、面试记录三种输入，`POST /api/import/resume`、`POST /api/import/jd`、`POST /api/import/interview` 规则解析出结构化预览；预览可逐条编辑，确认后通过现有写入端点追加到简历库 / 岗位追踪 / 复盘，不覆盖已有数据；解析层用 `ParseProvider` 接口预留 LLM 替换，PDF 提取用动态 import 隔离可选依赖。
- [x] LLM 结构化生成（AI 分析，第一版）：`AnalysisProvider` 接口 + 真实 LLM 实现 + 确定性规则桩，无 `LLM_API_KEY` 时自动降级到桩（测试与无 key 开发始终走桩，不打真实网络）；`POST /api/workbench/analysis/generate` 基于选中岗位 JD + 简历生成结构化预览，只返回预览、不写库；`/analysis` 报告头加岗位下拉 + 「AI 生成」按钮，生成后灌进 draft 让用户审阅，经现有 `PUT /api/workbench/analysis` 落库。`LLM_API_KEY` 仅服务端读取，LLM 输出经 `validateAnalysisInput` 校验，非法输出返回 502 且不覆盖已存分析。

## 6. MVP 验收标准

当前 MVP 目标是先交付一个可本地运行、核心数据可保存、AI/RAG 入口清晰的求职工作台基线；真实线上部署、多用户和付费级 AI 成本控制放到 Phase 4。

| 范围 | 验收标准 |
|---|---|
| 岗位追踪 | 用户可以新增、编辑、删除岗位；状态管道、搜索、筛选和右侧洞察能跟随最新岗位数据变化；刷新页面后数据仍存在。 |
| 简历库 | 用户可以编辑简历版本、项目经历和技能标签；保存后通过 `GET /api/resume` 读回一致数据；取消编辑不污染已保存数据。 |
| AI 分析 / 面试 / 复盘 | 三个页面已能从 SQLite 读取展示数据，并支持编辑/取消/保存；保存后通过 `GET /api/workbench` 读回一致数据，分模块 `PUT` 不会互相覆盖，取消编辑不污染已保存数据。 |
| 上传解析入口 | 支持至少一种简历文本来源（优先 PDF 或 TXT）和 JD 文本输入；解析结果必须先给用户确认，再写入简历或岗位数据。 |
| RAG 证据 | 每条 AI 建议都必须能关联到简历经历、JD 片段或用户记录中的明确来源；没有来源的建议只能标为“待验证”，不能伪装成证据。 |
| 本地交付 | `npm run verify:api` 与 `npm run build` 通过；README 中的本地运行命令可复现数据库迁移、种子数据和开发服务器。 |

## 7. 阶段路线与优先级

| 优先级 | 阶段 | 目标 | 依赖 | 预计投入 |
|---|---|---|---|---|
| P0 | Phase 3B 扩展：Workbench 写入 | ✅ 已完成：为 `Analysis / Interview / Review` 增加编辑态、分模块保存 API、验证脚本和错误处理。 | 现有 Workbench 九表与 `GET /api/workbench`。 | 已完成 |
| P1 | Phase 3B 扩展：上传解析入口 | ✅ 已完成：简历 PDF/文本、JD 文本、面试记录三种输入，规则解析预览，用户确认后追加保存；解析层预留 `ParseProvider` LLM 接口。 | Resume/Job 已持久化。 | 已完成 |
| P1 | Phase 3C：LLM 结构化生成 | ✅ 已完成：分析 / 面试题 / 复盘三条生成链路都走 `*Provider` 接口 + 真实 LLM + 规则桩降级，`POST /api/workbench/{analysis,interview,review}/generate` 各自生成结构化预览，用户审阅后经现有 PUT 落库；共享工具收敛到 `generation.ts`。 | 上传解析入口、稳定的数据结构。 | 已完成 |
| P2 | Phase 3C：RAG 证据检索 | ✅ 已完成（第一版·关键词检索）：`EvidenceChunk` 表 + `evidence-index.ts`（重建/惰性 JD 索引/关键词重叠检索），分析生成的引用绑定 `EvidenceChunk.id` 作 `sourceId`，命中不到标「待验证」；`POST /api/evidence/reindex` 重建索引。向量检索、扩展到面试/复盘引用待后续。 | LLM 输出结构、证据数据模型。 | 已完成 |
| P3 | Phase 4：产品化上线 | 加认证、多用户隔离、部署、备份、监控和权限边界。 | 单用户 MVP 稳定。 | 3-5 天 |

## 8. AI/RAG 技术方案

### 8.1 输入数据

- 岗位输入：`Job` 的职位名称、公司、城市、JD、状态、已有匹配分和备注字段。
- 简历输入：`ResumeVersion`、`ProjectExperience`、`SkillTag`，其中项目经历是 RAG 证据的核心来源。
- 工作台输入：面试题、复盘问题、改进计划可作为后续个性化建议的上下文。

### 8.2 LLM 输出合同

LLM 不直接返回自由文本给页面，而是返回结构化 JSON，由服务端校验后再入库或展示。第一批输出建议固定为：

- 匹配总结：岗位适配度、优势、风险、需要补强的关键词。
- 简历建议：建议文本、目标模块、优先级、引用来源。
- 面试题：题目、考察点、难度、建议回答要点。
- 复盘建议：问题归因、下一步行动、完成状态。

### 8.3 RAG 证据策略

- 切片对象：项目经历、技能标签、JD 段落、历史面试复盘。
- 最小证据单元：`sourceType`、`sourceId`、`quote`、`reason`，保证页面能展示“为什么这样建议”。
- 初期实现：可以先用 SQLite 保存证据片段和关键词检索结果；真实向量检索稳定后再引入向量库。
- 约束：AI 建议如果没有命中证据，必须降级为“待验证建议”，不进入 EvidenceMap 的强证据区域。

### 8.4 失败兜底

- LLM 调用失败：保留用户原始输入，提示稍后重试，不覆盖旧分析。
- JSON 校验失败：记录错误，返回可读提示，不把脏数据写入数据库。
- RAG 无匹配：允许生成通用准备建议，但必须明确“缺少可引用证据”。

## 9. 上传与解析方案

| 输入 | 第一版策略 | 保存目标 |
|---|---|---|
| 简历 PDF/TXT | 提取纯文本后生成结构化预览，用户确认后覆盖或追加到简历库。 | `ResumeVersion`、`ProjectExperience`、`SkillTag` |
| JD 文本/链接粘贴 | 第一版优先支持粘贴文本；链接抓取放到后续，避免网页反爬和版权问题。 | `Job.jd`、后续分析任务输入 |
| 面试记录文本 | 允许粘贴问题、回答和结果，保存为复盘记录。 | `ReviewRecord`、`ReviewQuestion`、`ImprovementItem` |

解析流程固定为：上传或粘贴 -> 提取文本 -> 结构化解析 -> 用户预览确认 -> 写入数据库 -> 触发后续 AI 分析。任何自动解析结果都不能绕过用户确认直接覆盖旧数据。

## 10. 产品指标

- 核心流程完成率：用户能从新增岗位走到简历选择、分析生成、面试准备和复盘保存。
- 证据覆盖率：进入 EvidenceMap 的 AI 建议必须 100% 带来源；整体建议中带证据的比例目标不低于 80%。
- 数据可靠性：保存后刷新页面数据一致；API 验证覆盖成功路径和核心错误路径。
- 使用效率：用户新增一个岗位并生成第一版分析的目标耗时控制在 3 分钟内。
- 质量反馈：用户可以标记 AI 建议“有用/不准确/需补证据”，为后续优化 prompt 和检索策略留入口。

## 11. 风险与应对

| 风险 | 影响 | 应对 |
|---|---|---|
| LLM 幻觉 | 错误建议会误导求职决策。 | 强制结构化输出和证据绑定；无证据建议降级显示。 |
| 简历隐私泄露 | 简历包含姓名、联系方式、项目经历等敏感信息。 | 上线前增加认证、用户隔离、最小化日志、明确第三方模型调用边界。 |
| 上传解析不稳定 | PDF/DOCX 格式复杂，可能解析错位。 | 第一版先支持 PDF/TXT 或粘贴文本；所有解析结果必须用户确认。 |
| LLM 成本不可控 | 多次分析和面试题生成会增加调用成本。 | 增加缓存、重试限制、按岗位复用结果；长文本先摘要再分析。 |
| SQLite 生产扩展性有限 | 多用户、并发和备份能力不足。 | MVP 阶段继续 SQLite；Phase 4 迁移 PostgreSQL 或托管数据库。 |
| 多用户数据串读 | 没有权限边界会造成严重数据风险。 | 引入认证时同步给核心表补 `userId`，API 按用户过滤并补隔离测试。 |

## 12. 非目标（当前阶段）

- 不做移动 App 原生开发。
- 不做与求职无关的通用招聘平台功能。
- 不在 Phase 3B 持久化基线中接入真实 LLM 或向量数据库。
- 不在 MVP 本地基线中承诺真实招聘平台投递、消息同步或第三方账号集成。

## 13. 验证与测试策略

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

`npm run verify:api` 不使用开发库 `app-next/prisma/dev.db`，而是创建临时 SQLite 数据库并在结束后清理。

后续新增能力时，测试覆盖按风险递增：

- API 集成测试：覆盖新增、读取、更新、删除、非法 JSON、缺失记录、空 payload。
- UI 流程测试：覆盖表单编辑、取消、保存、加载、错误和空状态。
- 上传解析测试：覆盖正常文件、空文件、超大文件、不支持格式和解析失败。
- AI 合同测试：用固定输入验证 LLM JSON schema、字段完整性和失败兜底。
- RAG 证据测试：确保 EvidenceMap 中每条证据都能追溯到真实 `sourceId`，没有孤儿引用。
- 权限隔离测试：引入认证后，验证用户只能读写自己的岗位、简历、分析和复盘数据。

## 14. 相关文档

- Workbench 持久化设计：`docs/superpowers/specs/2026-07-06-workbench-persistence-design.md`
- Workbench 实现计划：`docs/superpowers/plans/2026-07-06-workbench-persistence.md`
- Resume 持久化设计：`docs/superpowers/specs/2026-07-05-resume-persistence-design.md`
- Phase 3B 收口设计：`docs/superpowers/specs/2026-07-05-phase-3b-closeout-design.md`
- 任务进度：`progress.md`
- 阶段任务：`task_plan.md`
- 调研发现：`findings.md`
