# 项目计划书：AI 实习求职助手

日期：2026-07-06
状态：Phase 1 原型、Phase 2 Vite React 迁移、Phase 3B Next.js 地基、Job CRUD 持久化、Resume 可编辑持久化、Workbench 只读持久化均已完成。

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
| AI 分析 | `/analysis` | 岗位匹配报告、关键词权重、简历优化建议、引用来源 | 已通过 `GET /api/workbench` 只读持久化 |
| 面试准备 | `/interview` | 即将面试、AI 面试题、复习重点 | 已通过 `GET /api/workbench` 只读持久化 |
| 复盘 | `/review` | 面试记录、问题回顾、改进计划 | 已通过 `GET /api/workbench` 只读持久化 |

右侧 InsightPanel 随当前页面和选中岗位派生 AI 洞察。

## 4. 技术现状

- 当前主应用：`app-next/`。
- 栈：Next.js 15 App Router + React 19 + TypeScript + Tailwind + shadcn/ui 风格组件 + Prisma 6 + SQLite。
- API：`/api/jobs` 支持 GET/POST；`/api/jobs/[id]` 支持 GET/PATCH/DELETE；`/api/resume` 支持 GET/PUT；`/api/workbench` 支持 Analysis/Interview/Review 聚合读取。
- 数据：`Job`、Resume 三表、Workbench 九表均已落库。SQLite 中复合字段以 JSON 字符串保存，由 `src/lib/job-serialize.ts`、`src/lib/resume-data.ts`、`src/lib/workbench-data.ts` 统一转换。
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

## 6. 后续路线

### Phase 3B 扩展：剩余业务编辑流

- 为 `Analysis / Interview / Review` 增加表单编辑态和写入 API。
- 为简历补上传解析流。
- 补单元测试与更细的 API 集成测试。

### Phase 3C：真实 AI 能力

- 简历/JD 上传与解析。
- 调用 LLM 做匹配分析、关键词抽取、面试题生成。
- RAG：把简历经历向量化，检索出证据支撑每条建议，对应现有 EvidenceMap。

### Phase 4：产品化能力

- 用户认证与多用户隔离。
- 部署选型与环境配置。
- 数据备份、错误监控和更完整的权限边界。

## 7. 非目标（当前阶段）

- 不做移动 App 原生开发。
- 不做与求职无关的通用招聘平台功能。
- 不在 Phase 3B 持久化基线中接入真实 LLM 或向量数据库。

## 8. 验证策略

```powershell
cd C:\Users\Alane\Documents\求职\app-next
npm run verify:api
npm run build
```

`npm run verify:api` 不使用开发库 `app-next/prisma/dev.db`，而是创建临时 SQLite 数据库并在结束后清理。

## 9. 相关文档

- Workbench 持久化设计：`docs/superpowers/specs/2026-07-06-workbench-persistence-design.md`
- Workbench 实现计划：`docs/superpowers/plans/2026-07-06-workbench-persistence.md`
- Resume 持久化设计：`docs/superpowers/specs/2026-07-05-resume-persistence-design.md`
- Phase 3B 收口设计：`docs/superpowers/specs/2026-07-05-phase-3b-closeout-design.md`
- 任务进度：`progress.md`
- 阶段任务：`task_plan.md`
- 调研发现：`findings.md`
