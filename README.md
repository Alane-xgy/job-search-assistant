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

`Analysis / Interview / Review` 的编辑流与表单状态已完成；下一步做真实简历/JD 上传解析、LLM 匹配分析、关键词抽取、面试题生成和 RAG 证据检索。上线前还需要认证、多用户隔离、部署配置和数据备份策略。
