# AI 实习求职助手

面向学生 / 应届求职者的 AI 求职工作台，把投递管理、简历/JD 分析、面试准备和复盘整合到一个界面。

当前主应用位于 `app-next/`：Next.js 15 + React 19 + TypeScript + Tailwind + Prisma + SQLite。

根目录的 `index.html` / `styles.css` / `app.js` 和 `web/` Vite 版本保留为早期原型与迁移参考。

## 当前状态

- Phase 1：静态 HTML/CSS/JS 高保真原型完成，覆盖岗位追踪、简历库、AI 分析、面试准备、复盘 5 页。
- Phase 2：Vite React + shadcn/ui 迁移完成，保留为组件化前端参考。
- Phase 3B：Next.js App Router、Prisma、SQLite、Job CRUD API、岗位新增/编辑/删除链路完成。
- Resume：简历版本、项目经历、技能标签已落库，支持 `GET /api/resume` 和 `PUT /api/resume`，`/resume` 页面可编辑保存。
- Workbench：`Analysis / Interview / Review` 已完成可编辑持久化基线，`GET /api/workbench` 聚合读取三页数据，`PUT /api/workbench/analysis`、`PUT /api/workbench/interview`、`PUT /api/workbench/review` 分模块保存页面数据，三页支持编辑保存。
- 上传解析入口：`/import` 页支持简历 PDF 上传 / 简历文本粘贴、JD 文本粘贴、面试记录粘贴，`POST /api/import/resume`、`POST /api/import/jd`、`POST /api/import/interview` 用规则解析生成结构化预览。预览可逐条编辑，确认后**追加**到简历库 / 岗位追踪 / 复盘（走现有写入端点，不覆盖已有数据）。解析层通过 `ParseProvider` 接口预留，后续可替换为 LLM 解析。
- AI 结构化生成（Analysis / Interview / Review）：三页均可选岗位后点「AI 生成」——`POST /api/workbench/analysis/generate` 生成关键词、优化建议、引用来源；`POST /api/workbench/interview/generate` 生成面试题 + 复习重点（`upcomingInterviews` 是用户日程，保持空）；`POST /api/workbench/review/generate` 生成问题回顾 + 改进计划（`records` 是用户真实记录，保持空）。生成只返回**预览**，灌进编辑器让用户审阅，确认后走现有 `PUT /api/workbench/*` 落库。三条链路共享 `src/lib/generation.ts` 工具，各走 provider 接口：配置了 `LLM_API_KEY` 用 OpenAI 兼容模型，未配置时自动降级到确定性规则桩，离线也能用。密钥仅在服务端读取，不进客户端包。
- RAG 证据检索：`EvidenceChunk` 表存简历/技能/复盘/JD 的可检索片段，`POST /api/evidence/reindex` 重建全局索引，JD 片段在生成时按岗位惰性构建。分析生成的引用会用关键词检索命中真实片段并绑定 `EvidenceChunk.id` 作 `sourceId`，命中不到的标「待验证」，不伪装成证据。分析页引用卡区分「可追溯」/「待验证」。检索为纯关键词重叠（无向量库），后续可升级。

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

## 下一步

AI 结构化生成已覆盖分析、面试题、复盘三条链路（LLM + 规则桩降级），分析引用已接入 RAG 证据检索（关键词命中真实片段并绑定可追溯 `sourceId`，命中不到标「待验证」）。下一步可把关键词检索升级为向量检索、给面试/复盘生成也接入证据绑定，并把上传解析层的 `ParseProvider` 规则实现替换为 LLM 实现。上线前还需要认证、多用户隔离、部署配置和数据备份策略。
