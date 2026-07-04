# 项目计划书：AI 实习求职助手

日期：2026-07-04
状态：Phase 1（原型）已完成，Phase 2（迁移）已完成，Phase 3 待启动

## 1. 产品定位

面向学生 / 应届求职者的 AI 求职工作台，把「投递管理 + 简历/JD 分析 + 面试准备 + 复盘」整合到一个界面。核心差异点：用 RAG 证据卡片（简历 → 项目经历 → JD 关键词的连线）解释每一条 AI 建议的来源，而不是聊天式黑盒输出。

## 2. 目标用户与场景

- 同时投递多个岗位、需要追踪各岗位状态的求职者。
- 需要针对不同岗位定制简历、量化匹配度的人。
- 面试前需要快速生成针对性题目、面试后需要结构化复盘的人。

## 3. 核心功能模块（当前 5 页）

| 模块 | 路由 | 内容 |
|---|---|---|
| 岗位追踪 | `/` | 投递概览、5 段状态管道、岗位列表、搜索、状态筛选、岗位详情 |
| 简历库 | `/resume` | 简历版本、项目经历、技能标签、可被 RAG 引用的经历证据 |
| AI 分析 | `/analysis` | 岗位匹配报告、关键词权重、简历优化建议、引用来源 |
| 面试准备 | `/interview` | 即将面试、AI 面试题、复习重点 |
| 复盘 | `/review` | 面试记录、问题回顾、改进计划 |

右侧 InsightPanel 随当前页面和选中岗位派生 AI 洞察。

## 4. 技术现状

- 栈：Vite + React 18 + TypeScript + Tailwind + shadcn/ui + react-router（`web/`）。
- 组件：shadcn 核心控件（Button/Card/Badge/Input/Table/Progress）+ 自定义特色件（ScoreRing / PipelineLanes / EvidenceMap / AppLayout 三栏骨架）。
- 数据：纯前端静态数据 `data/mock.ts` + 类型定义 `types.ts`，无后端。
- 状态：全局 Context（selectedId / query / status）+ 页面级 useState。
- 验证：`npm run build` 通过，`node verify.mjs` 通过。
- 旧静态原型（`index.html` / `styles.css` / `app.js`）保留作参考。

## 5. 已完成

- [x] Phase 1：静态 HTML/CSS/JS 高保真原型，5 个可点击页面 + 真实中文演示数据。
- [x] Phase 2：迁移到 Vite React + shadcn/ui，视觉近像素级还原，构建与验收通过。

## 6. 后续路线（Phase 3+，方向待用户确认优先级）

Phase 2 的设计明确把「后端 / 真实 AI」列为非目标。要让原型变成可用产品，需要跨过这条线。以下为候选方向，按依赖关系排列：

### Phase 3A：前端交互深化（纯前端，无需后端）
- 岗位增删改、状态拖拽流转、表单校验。
- 简历版本管理的编辑态。
- localStorage 持久化，刷新不丢数据。
- 空状态、加载态、错误态补全。

### Phase 3B：后端与数据持久化
- 选型（如 Node + SQLite/Postgres，或 Serverless）。
- 数据模型落库（Job / Resume / Analysis / Interview / Review）。
- REST/GraphQL API，前端接入替换 mock。
- 用户认证与多用户隔离。

### Phase 3C：真实 AI 能力
- 简历/JD 上传与解析。
- 调用 LLM 做匹配分析、关键词抽取、面试题生成。
- RAG：把简历经历向量化，检索出证据支撑每条建议（对应现有 EvidenceMap）。

## 7. 非目标（现阶段）

- 不做移动 App 原生开发。
- 不做与求职无关的通用招聘平台功能。

## 8. 验证策略

- 每阶段先写验收脚本 / 测试，再实现让其通过。
- 前端：`npm run build` + `verify.mjs`。
- 后端引入后：补单元测试 + API 集成测试。

## 9. 相关文档

- 迁移设计规格：`docs/superpowers/specs/2026-07-04-vite-react-shadcn-migration-design.md`
- 任务进度：`progress.md`
- 阶段任务：`task_plan.md`
- 调研发现：`findings.md`
