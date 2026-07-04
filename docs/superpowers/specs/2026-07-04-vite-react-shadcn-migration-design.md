# 设计文档：静态原型迁移到 Vite React + shadcn/ui

日期：2026-07-04
状态：已批准，待实现

## 背景

当前 Phase 1 原型是手写的静态 `index.html` / `styles.css` / `app.js`，包含 5 个页面（岗位追踪、简历库、AI 分析、面试准备、复盘）、完整的视觉 token 和真实中文演示数据。目标是把它迁移成 Vite React + shadcn/ui 版本，并借机打磨字体、卡片、侧边栏、表格、按钮、状态标签，让 Phase 1 更像真正的产品。

## 目标

- 用 Vite + React + TypeScript + Tailwind + shadcn/ui + react-router 重建原型。
- 视觉几乎像素级还原现有 style token，实现方式换成 Tailwind + shadcn。
- 组件化：核心控件用 shadcn，特色件自定义。
- 保持纯前端 + 静态数据，不引入后端。
- 借迁移提升字体层级、卡片质感、侧边栏、表格、按钮、状态标签。

## 非目标

- 不接后端、数据库、认证、真实 AI 调用。
- 不做数据持久化。
- 不做与当前 5 个页面无关的新功能。

## 技术决策（已与用户确认）

- 状态与数据：纯前端 state + 静态数据。
- 路由：react-router 多路由。
- shadcn 深度：核心控件用 shadcn，特色件自定义。
- 项目位置：新建 `web/` 子目录放 Vite 项目，旧文件保留作参考。
- 视觉：完整迁移现有视觉 token。
- 语言：TypeScript。

## 项目结构

```
求职/
├─ index.html, styles.css, app.js   # 旧原型，保留参考
├─ web/                             # 新 Vite React 项目
│  ├─ src/
│  │  ├─ main.tsx                   # 入口 + 路由
│  │  ├─ App.tsx                    # 路由表 + AppLayout
│  │  ├─ index.css                  # Tailwind + 迁移的 CSS 变量
│  │  ├─ lib/utils.ts               # shadcn cn()
│  │  ├─ types.ts                   # 数据类型
│  │  ├─ data/mock.ts               # 静态数据（从 app.js 抽出）
│  │  ├─ state/app-state.tsx        # 全局 Context（selectedId/query/status/page）
│  │  ├─ components/
│  │  │  ├─ ui/                     # shadcn 组件
│  │  │  └─ app/                    # AppLayout/Sidebar/Topbar/InsightPanel/ScoreRing/PipelineLanes/EvidenceMap...
│  │  └─ pages/                     # Dashboard/Resume/Analysis/Interview/Review
```

## 视觉 token 迁移

把 `styles.css` 的 `:root` 变量搬到 shadcn CSS 变量体系 + Tailwind theme：

- 颜色：canvas/surface/border/text/primary/success/warning/danger/ai + 各 soft 变体，映射到 Tailwind 语义色和 shadcn 的 `--background`/`--foreground`/`--primary` 等。
- 圆角：shell/panel/control/chip → Tailwind `borderRadius` 扩展。
- 阴影：soft/panel/popover → Tailwind `boxShadow` 扩展。
- 字体栈：苹果系统字体 + PingFang SC / Microsoft YaHei，保持不变。

## 组件划分

用 shadcn：Button（primary/secondary/ghost variant）、Card、Table、Badge（状态标签 / AI badge / filter chip）、Input（搜索框）、Progress（完整度 / 关键词条）。

自定义特色件：
- `ScoreRing`：conic-gradient 评分环。
- `PipelineLanes`：5 段状态泳道。
- `EvidenceMap`：简历 → 项目 → JD 连线图。
- `AppLayout` / `Sidebar` / `Topbar` / `InsightPanel`：三栏工作台骨架。

## 路由与状态

- 路由：`/`(dashboard)、`/resume`、`/analysis`、`/interview`、`/review`。`AppLayout` 作为 layout route。侧边栏用 `NavLink` 自动高亮。
- 状态：全局共享（selectedId、query、status、page）放 React Context；页面级用 `useState`；数据静态 import。
- InsightPanel：内容随当前页面 + 选中岗位派生，与旧版行为一致。

## 打磨重点

- 字体：明确字号/字重/行高层级，中文行高调舒适。
- 卡片：统一 Card padding/圆角/边框/hover 态。
- 侧边栏：NavLink 高亮、icon 对齐、完整度卡片。
- 表格：shadcn Table 替代手写 grid，表头/对齐更规整。
- 按钮：三种 variant 统一 hover/focus/disabled 态。
- 状态标签：Badge 承载 6 种岗位状态色 + AI badge + filter chip。

## 验证

- 先写验收脚本检查关键路由/组件/构建产物，再逐步实现让其通过。
- 最终 `npm run build` 能构建、`npm run dev` 能起。

## 错误处理

- 搜索/筛选无结果：显示空状态提示（沿用旧版「没有找到匹配岗位」）。
- 路由未匹配：重定向到 dashboard。
