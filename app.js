const statusLabels = {
  NOT_APPLIED: "未投递",
  APPLIED: "已投递",
  WRITTEN_TEST: "笔试",
  INTERVIEW: "面试",
  OFFER: "Offer",
  REJECTED: "拒绝",
};

const jobs = [
  {
    id: "fullstack",
    title: "全栈开发实习生",
    company: "星河智能",
    city: "上海",
    salary: "200-300/天",
    status: "INTERVIEW",
    matchScore: 86,
    jd: "参与 AI 招聘产品的前后端开发，负责 React 页面、Node API、PostgreSQL 数据建模，并协助构建基于向量检索的候选人匹配能力。",
    summary: "你的 Next.js 项目经历与岗位要求高度相关，但后端部署经验需要补充证据。",
    strengths: ["Next.js 和 TypeScript 经验能覆盖前端要求", "PostgreSQL 项目经验与岗位数据建模要求匹配", "RAG 项目经历可支撑 AI 应用开发叙事"],
    risks: ["缺少生产环境日志和监控经验", "需要补充一个可讲清楚的后端权限设计", "简历中 pgvector 的成果指标还不够具体"],
    evidence: [
      {
        type: "项目经历",
        title: "AI 求职助手",
        quote: "使用 PostgreSQL 与 pgvector 存储文档切块，并基于语义检索生成岗位匹配分析。",
        relevance: "高",
      },
      {
        type: "简历",
        title: "全栈项目",
        quote: "负责 Next.js 页面、API 路由、Prisma schema 与部署配置。",
        relevance: "高",
      },
      {
        type: "岗位 JD",
        title: "岗位要求",
        quote: "熟悉 React、Node.js、PostgreSQL，有 AI 应用开发经验优先。",
        relevance: "高",
      },
    ],
    prep: [
      { title: "准备 RAG 流程讲解", detail: "用 90 秒说明切块、embedding、检索、引用来源。", priority: "high" },
      { title: "补充权限设计", detail: "准备用户数据隔离和 API key 保护的回答。", priority: "normal" },
      { title: "复习 SQL 索引", detail: "重点看复合索引、向量索引和慢查询排查。", priority: "normal" },
    ],
  },
  {
    id: "frontend",
    title: "前端开发实习生",
    company: "云栖工具",
    city: "杭州",
    salary: "180-260/天",
    status: "APPLIED",
    matchScore: 78,
    jd: "负责企业工具的仪表盘、表格、筛选器与数据可视化组件，要求熟悉 React、状态管理、组件抽象与响应式布局。",
    summary: "前端方向匹配较好，视觉原型和组件拆分可以成为主要讲点。",
    strengths: ["仪表盘 UI 与岗位产品形态一致", "React 组件化经验可直接复用", "能展示响应式设计和状态筛选交互"],
    risks: ["缺少复杂表格性能优化证据", "数据可视化经验需要准备更具体案例"],
    evidence: [
      {
        type: "项目经历",
        title: "岗位追踪仪表盘",
        quote: "实现岗位列表、状态筛选、详情面板与 AI 洞察栏的响应式工作台。",
        relevance: "高",
      },
      {
        type: "岗位 JD",
        title: "岗位要求",
        quote: "熟悉 React 组件抽象，能独立完成复杂中后台页面。",
        relevance: "中",
      },
    ],
    prep: [
      { title: "讲组件边界", detail: "说明导航、列表、详情、洞察栏如何拆分。", priority: "high" },
      { title: "准备响应式细节", detail: "解释移动端如何重排 AI 洞察面板。", priority: "normal" },
    ],
  },
  {
    id: "ai-app",
    title: "AI 应用开发实习生",
    company: "矩阵实验室",
    city: "北京",
    salary: "250-350/天",
    status: "OFFER",
    matchScore: 91,
    jd: "参与 LLM 应用开发，负责提示词、结构化输出、RAG 检索、用户反馈闭环和 AI 结果可信度展示。",
    summary: "这是当前最适合展示的岗位，RAG 和引用来源是强匹配点。",
    strengths: ["RAG 证据展示与岗位重点高度一致", "结构化 AI 输出适合讲工程可靠性", "求职场景真实，产品闭环清晰"],
    risks: ["需要讲清楚如何评估 AI 输出质量", "需要准备 embedding 成本和延迟控制方案"],
    evidence: [
      {
        type: "项目经历",
        title: "RAG 匹配报告",
        quote: "每个关键结论都绑定简历、项目经历或 JD 片段，避免无依据建议。",
        relevance: "高",
      },
      {
        type: "简历",
        title: "AI 工程能力",
        quote: "封装 LLM 调用、结构化 JSON 输出、错误状态和结果持久化。",
        relevance: "高",
      },
    ],
    prep: [
      { title: "准备可信 AI 讲法", detail: "引用来源、拒答、固定测试集和人工反馈。", priority: "high" },
      { title: "补成本控制", detail: "说明缓存、chunk 限制和按需分析。", priority: "normal" },
    ],
  },
  {
    id: "backend",
    title: "后端开发实习生",
    company: "北辰数据",
    city: "深圳",
    salary: "180-280/天",
    status: "WRITTEN_TEST",
    matchScore: 64,
    jd: "负责业务 API、数据库设计、鉴权、日志、队列任务和服务稳定性。要求熟悉 Node.js 或 Java 后端基础。",
    summary: "岗位可投，但当前简历里后端深度证据不足，需要补 API 设计和稳定性讲解。",
    strengths: ["Prisma schema 和 API 路由经验可覆盖基础要求", "数据库设计能作为切入点"],
    risks: ["日志、队列、服务稳定性经验不足", "缺少压测或性能优化案例"],
    evidence: [
      {
        type: "简历",
        title: "后端基础",
        quote: "使用 API Route 实现岗位 CRUD、AI 分析和用户资料管理。",
        relevance: "中",
      },
      {
        type: "岗位 JD",
        title: "岗位要求",
        quote: "需要了解鉴权、日志、队列任务和服务稳定性。",
        relevance: "中",
      },
    ],
    prep: [
      { title: "补鉴权流程图", detail: "准备登录态、权限校验和用户隔离讲解。", priority: "high" },
      { title: "复习 HTTP 错误码", detail: "覆盖 401、403、404、409、429、500。", priority: "normal" },
    ],
  },
];

const resumeVersions = [
  { name: "AI 应用方向", target: "LLM / RAG / AI 产品", score: "91%", updated: "今天", status: "主推" },
  { name: "前端工程方向", target: "React / 仪表盘 / 可视化", score: "84%", updated: "昨天", status: "可投" },
  { name: "后端工程方向", target: "Node / PostgreSQL / API", score: "72%", updated: "3 天前", status: "待补强" },
];

const projectExperiences = [
  {
    title: "AI 实习求职助手",
    tags: ["RAG", "Next.js", "PostgreSQL"],
    detail: "把简历、岗位 JD、面试复盘整理成可检索证据，用 AI 生成匹配分析、风险点和面试准备清单。",
  },
  {
    title: "岗位追踪工作台",
    tags: ["React", "Dashboard", "Responsive"],
    detail: "构建投递管道、岗位详情、状态筛选和右侧洞察栏，支持快速浏览多岗位进度。",
  },
  {
    title: "结构化 AI 输出实验",
    tags: ["JSON", "Prompt", "Evaluation"],
    detail: "设计稳定的输出 schema，把 AI 结论拆成优势、风险、引用和下一步动作。",
  },
];

const skillTags = ["React", "TypeScript", "Next.js", "Node.js", "PostgreSQL", "Prisma", "RAG", "Prompt Engineering", "UI 原型", "产品拆解", "面试复盘"];

const analysisKeywords = [
  { label: "RAG 检索", weight: "强匹配", score: 94 },
  { label: "结构化输出", weight: "强匹配", score: 89 },
  { label: "React 页面", weight: "稳定覆盖", score: 86 },
  { label: "成本控制", weight: "需补证据", score: 62 },
];

const analysisRecommendations = [
  "把 RAG 项目补充成“输入、检索、引用、反馈”的完整链路。",
  "在 AI 应用方向简历里加入可量化指标，例如检索命中率、分析耗时或候选岗位数量。",
  "给后端能力补一个鉴权或数据隔离案例，降低全栈岗位风险。",
];

const analysisCitations = [
  { source: "简历版本 / AI 应用方向", quote: "封装 LLM 调用并输出结构化匹配报告。", reason: "证明 AI 工程能力" },
  { source: "项目经历 / AI 实习求职助手", quote: "基于简历和 JD 片段生成可追溯建议。", reason: "证明 RAG 与引用来源设计" },
  { source: "岗位 JD / 矩阵实验室", quote: "要求熟悉 RAG 检索、用户反馈闭环和可信度展示。", reason: "岗位核心要求" },
];

const upcomingInterviews = [
  { role: "全栈开发实习生", company: "星河智能", time: "明天 15:00", round: "二面", focus: "RAG 流程、数据库建模、权限设计" },
  { role: "AI 应用开发实习生", company: "矩阵实验室", time: "周五 10:30", round: "HR 面", focus: "项目动机、协作方式、实习时间" },
];

const interviewQuestions = [
  { topic: "RAG", question: "如果检索结果与用户问题不相关，你会怎么发现并修正？", level: "高频" },
  { topic: "系统设计", question: "如何设计一个支持多用户简历和 JD 检索的权限模型？", level: "重点" },
  { topic: "前端", question: "这个工作台在移动端如何重排，哪些信息优先保留？", level: "补充" },
  { topic: "数据库", question: "pgvector 检索和普通 SQL 查询在索引设计上有什么差异？", level: "重点" },
];

const interviewFocus = ["90 秒项目介绍", "RAG 可信度展示", "PostgreSQL schema 设计", "AI 输出失败兜底", "简历里的量化指标"];

const reviewRecords = [
  { company: "云栖工具", role: "前端开发实习生", round: "一面", result: "待反馈", score: "B+", issue: "表格性能讲得不够具体" },
  { company: "矩阵实验室", role: "AI 应用开发实习生", round: "技术面", result: "通过", score: "A-", issue: "成本控制回答可以更完整" },
  { company: "北辰数据", role: "后端开发实习生", round: "笔试", result: "进行中", score: "B", issue: "HTTP 与数据库题需复习" },
];

const reviewQuestions = [
  { topic: "追问", question: "为什么选择 pgvector，而不是把检索交给外部向量数据库？" },
  { topic: "追问", question: "AI 分析结果出现错误时，用户如何知道并纠正？" },
  { topic: "表达", question: "项目介绍第一分钟需要先讲业务价值，再讲技术链路。" },
];

const improvementPlan = [
  { title: "补量化指标", detail: "给 RAG 项目补充检索耗时、文档数量、生成成功率。", status: "本周" },
  { title: "准备后端稳定性案例", detail: "补充日志、错误码、限流和重试策略。", status: "2 天内" },
  { title: "沉淀复盘模板", detail: "每次面试后记录问题、回答质量、证据缺口和下一步。", status: "持续" },
];

const pageContent = {
  dashboard: {
    kicker: "2026 春招实习",
    title: "今天要推进哪些岗位？",
    action: "新增岗位",
    insightTitle: "AI 匹配分析",
    insightBadge: "RAG",
    score: 86,
    summary: "你的 Next.js 项目经历与岗位要求高度相关，但后端部署经验需要补充证据。",
  },
  resume: {
    kicker: "简历资料库",
    title: "哪些经历可以支撑投递？",
    action: "上传简历",
    insightTitle: "简历证据密度",
    insightBadge: "Profile",
    score: 86,
    summary: "AI 应用方向证据最完整，后端工程方向还缺少稳定性与鉴权案例。",
    evidence: [
      { type: "简历版本", title: "AI 应用方向", quote: "覆盖 RAG、结构化输出、引用来源和反馈闭环。", relevance: "高" },
      { type: "项目经历", title: "岗位追踪工作台", quote: "可以证明仪表盘、状态筛选和响应式组件能力。", relevance: "中" },
    ],
    prep: [
      { title: "补一条后端指标", detail: "把 API 设计、权限校验或日志处理写成可引用经历。", priority: "high" },
      { title: "清理版本命名", detail: "让投递方向与简历版本一一对应。", priority: "normal" },
    ],
  },
  analysis: {
    kicker: "AI 分析中心",
    title: "这份 JD 与简历匹配在哪里？",
    action: "生成报告",
    insightTitle: "岗位匹配报告",
    insightBadge: "RAG",
    score: 88,
    summary: "AI 应用方向的匹配度最高，核心证据集中在 RAG、可信输出和项目闭环。",
    evidence: analysisCitations.map((item) => ({
      type: "引用来源",
      title: item.source,
      quote: item.quote,
      relevance: "高",
    })),
    prep: [
      { title: "补成本控制回答", detail: "准备缓存、限流、chunk 限制和模型选择的取舍。", priority: "high" },
      { title: "沉淀报告结构", detail: "固定为优势、风险、引用、行动建议四段。", priority: "normal" },
    ],
  },
  interview: {
    kicker: "面试准备",
    title: "下一场面试要先准备什么？",
    action: "模拟面试",
    insightTitle: "面试准备",
    insightBadge: "Prep",
    score: 74,
    summary: "两场面试都需要围绕 RAG 可信度展开，系统设计和成本控制是最可能被追问的点。",
    evidence: [
      { type: "题库", title: "RAG 追问", quote: "如果检索结果不相关，你会怎么发现并修正？", relevance: "高" },
      { type: "题库", title: "权限设计", quote: "如何隔离多用户的简历、JD 与分析结果？", relevance: "高" },
    ],
    prep: [
      { title: "先练项目介绍", detail: "从用户痛点进入，再讲 RAG 与引用来源。", priority: "high" },
      { title: "补一版系统图", detail: "把前端、API、数据库、LLM 调用和向量检索串起来。", priority: "normal" },
    ],
  },
  review: {
    kicker: "面试复盘",
    title: "哪些回答需要下一轮迭代？",
    action: "新增复盘",
    insightTitle: "复盘改进",
    insightBadge: "Loop",
    score: 69,
    summary: "复盘显示技术链路讲得清楚，但量化指标、成本控制和后端稳定性仍是下一轮重点。",
    evidence: [
      { type: "面试记录", title: "矩阵实验室技术面", quote: "RAG 流程回答顺畅，成本控制被追问。", relevance: "高" },
      { type: "面试记录", title: "云栖工具一面", quote: "表格性能优化案例不够具体。", relevance: "中" },
    ],
    prep: [
      { title: "补量化指标", detail: "把项目成果写成可复述的数字。", priority: "high" },
      { title: "固定复盘模板", detail: "记录问题、回答、证据缺口和下一步。", priority: "normal" },
    ],
  },
};

const state = {
  selectedId: jobs[0].id,
  query: "",
  status: "ALL",
  page: "dashboard",
};

const navItems = document.querySelectorAll("[data-page-target]");
const pages = document.querySelectorAll("[data-page]");
const topbarKicker = document.querySelector("[data-topbar-kicker]");
const topbarTitle = document.querySelector("[data-topbar-title]");
const primaryAction = document.querySelector("[data-primary-action]");
const mainWorkspace = document.querySelector(".main-workspace");
const jobList = document.querySelector("[data-job-list]");
const searchInput = document.querySelector("[data-search]");
const filterContainer = document.querySelector("[data-status-filters]");
const detailTitle = document.querySelector("[data-detail-title]");
const detailStatus = document.querySelector("[data-detail-status]");
const detailCompany = document.querySelector("[data-detail-company]");
const detailCity = document.querySelector("[data-detail-city]");
const detailSalary = document.querySelector("[data-detail-salary]");
const detailJd = document.querySelector("[data-detail-jd]");
const strengthsList = document.querySelector("[data-strengths]");
const risksList = document.querySelector("[data-risks]");
const scoreRing = document.querySelector("[data-score-ring]");
const matchScore = document.querySelector("[data-match-score]");
const matchSummary = document.querySelector("[data-match-summary]");
const insightTitle = document.querySelector("[data-insight-title]");
const insightBadge = document.querySelector("[data-insight-badge]");
const insightKicker = document.querySelector("[data-insight-kicker]");
const evidenceList = document.querySelector("[data-evidence-list]");
const prepList = document.querySelector("[data-prep-list]");
const runAnalysisButton = document.querySelector("[data-run-analysis]");

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

function filterJobs() {
  return jobs.filter((job) => {
    const matchesQuery = [job.title, job.company, job.city, job.jd]
      .join(" ")
      .toLowerCase()
      .includes(state.query.trim().toLowerCase());
    const matchesStatus = state.status === "ALL" || job.status === state.status;
    return matchesQuery && matchesStatus;
  });
}

function renderJobs() {
  const visibleJobs = filterJobs();
  jobList.innerHTML = "";

  if (visibleJobs.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent = "没有找到匹配岗位。换个关键词或状态试试。";
    jobList.append(empty);
    return;
  }

  visibleJobs.forEach((job) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = `job-row ${job.id === state.selectedId ? "active" : ""}`;
    row.addEventListener("click", () => selectJob(job.id));

    row.innerHTML = `
      <div>
        <div class="job-title">${job.title}</div>
        <div class="job-meta">
          <span>${job.company}</span>
          <span>${job.city}</span>
          <span>${statusLabels[job.status]}</span>
        </div>
      </div>
      <span class="job-score">${job.matchScore}%</span>
    `;

    jobList.append(row);
  });
}

function renderList(target, items) {
  target.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    target.append(li);
  });
}

function renderEvidence(items) {
  evidenceList.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "evidence-card";
    card.innerHTML = `
      <header>
        <strong>${item.title}</strong>
        <span class="source-type">${item.type} · ${item.relevance}</span>
      </header>
      <p>${item.quote}</p>
    `;
    evidenceList.append(card);
  });
}

function renderPrep(items) {
  prepList.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "prep-card";
    card.innerHTML = `
      <header>
        <strong>${item.title}</strong>
        <span class="priority ${item.priority === "high" ? "high" : ""}">${item.priority === "high" ? "优先" : "常规"}</span>
      </header>
      <p>${item.detail}</p>
    `;
    prepList.append(card);
  });
}

function renderInsight(content, fallbackJob) {
  const source = content ?? pageContent.dashboard;
  insightKicker.textContent = source.kicker;
  insightTitle.textContent = source.insightTitle;
  insightBadge.textContent = source.insightBadge;
  scoreRing.style.setProperty("--score", source.score ?? fallbackJob.matchScore);
  matchScore.textContent = `${source.score ?? fallbackJob.matchScore}%`;
  matchSummary.textContent = source.summary ?? fallbackJob.summary;
  renderEvidence(source.evidence ?? fallbackJob.evidence);
  renderPrep(source.prep ?? fallbackJob.prep);
}

function selectJob(id) {
  state.selectedId = id;
  const job = jobs.find((item) => item.id === id) ?? jobs[0];

  detailTitle.textContent = job.title;
  detailStatus.textContent = statusLabels[job.status];
  detailStatus.dataset.status = job.status;
  detailCompany.textContent = job.company;
  detailCity.textContent = job.city;
  detailSalary.textContent = job.salary;
  detailJd.textContent = job.jd;

  renderList(strengthsList, job.strengths);
  renderList(risksList, job.risks);

  if (state.page === "dashboard") {
    scoreRing.style.setProperty("--score", job.matchScore);
    matchScore.textContent = `${job.matchScore}%`;
    matchSummary.textContent = job.summary;
    renderEvidence(job.evidence);
    renderPrep(job.prep);
  }

  renderJobs();
}

function renderResumePage() {
  const versionsTable = document.querySelector("[data-resume-versions]");
  versionsTable.innerHTML = `
    <div class="table-row table-head">
      <span>版本</span><span>投递方向</span><span>匹配</span><span>更新</span><span>状态</span>
    </div>
    ${resumeVersions
      .map(
        (item) => `
          <div class="table-row">
            <strong>${item.name}</strong>
            <span>${item.target}</span>
            <span>${item.score}</span>
            <span>${item.updated}</span>
            <span>${item.status}</span>
          </div>
        `,
      )
      .join("")}
  `;

  const experienceGrid = document.querySelector("[data-project-experiences]");
  experienceGrid.innerHTML = projectExperiences
    .map(
      (item) => `
        <article class="experience-card">
          <h3>${item.title}</h3>
          <p>${item.detail}</p>
          <div class="mini-tags">${item.tags.map((tag) => `<span>${tag}</span>`).join("")}</div>
        </article>
      `,
    )
    .join("");

  document.querySelector("[data-skill-tags]").innerHTML = skillTags.map((tag) => `<span>${tag}</span>`).join("");
}

function renderAnalysisPage() {
  document.querySelector("[data-analysis-keywords]").innerHTML = analysisKeywords
    .map(
      (item) => `
        <article class="keyword-card">
          <div>
            <strong>${item.label}</strong>
            <span>${item.weight}</span>
          </div>
          <div class="keyword-meter"><span style="width: ${item.score}%"></span></div>
        </article>
      `,
    )
    .join("");

  document.querySelector("[data-analysis-recommendations]").innerHTML = analysisRecommendations
    .map((item) => `<article class="recommendation-card">${item}</article>`)
    .join("");

  document.querySelector("[data-analysis-citations]").innerHTML = analysisCitations
    .map(
      (item) => `
        <article class="citation-card">
          <div>
            <strong>${item.source}</strong>
            <span>${item.reason}</span>
          </div>
          <p>${item.quote}</p>
        </article>
      `,
    )
    .join("");
}

function renderInterviewPage() {
  document.querySelector("[data-upcoming-interviews]").innerHTML = upcomingInterviews
    .map(
      (item) => `
        <article class="interview-card">
          <div>
            <strong>${item.company}</strong>
            <span>${item.role} · ${item.round}</span>
          </div>
          <b>${item.time}</b>
          <p>${item.focus}</p>
        </article>
      `,
    )
    .join("");

  document.querySelector("[data-interview-questions]").innerHTML = interviewQuestions
    .map(
      (item) => `
        <article class="question-card">
          <span>${item.topic} · ${item.level}</span>
          <strong>${item.question}</strong>
        </article>
      `,
    )
    .join("");

  document.querySelector("[data-interview-focus]").innerHTML = interviewFocus
    .map((item) => `<article class="focus-item">${item}</article>`)
    .join("");
}

function renderReviewPage() {
  document.querySelector("[data-review-records]").innerHTML = `
    <div class="table-row table-head">
      <span>公司</span><span>岗位</span><span>轮次</span><span>结果</span><span>主要缺口</span>
    </div>
    ${reviewRecords
      .map(
        (item) => `
          <div class="table-row">
            <strong>${item.company}</strong>
            <span>${item.role}</span>
            <span>${item.round}</span>
            <span>${item.result} · ${item.score}</span>
            <span>${item.issue}</span>
          </div>
        `,
      )
      .join("")}
  `;

  document.querySelector("[data-review-questions]").innerHTML = reviewQuestions
    .map(
      (item) => `
        <article class="question-card">
          <span>${item.topic}</span>
          <strong>${item.question}</strong>
        </article>
      `,
    )
    .join("");

  document.querySelector("[data-improvement-plan]").innerHTML = improvementPlan
    .map(
      (item) => `
        <article class="improvement-card">
          <span>${item.status}</span>
          <strong>${item.title}</strong>
          <p>${item.detail}</p>
        </article>
      `,
    )
    .join("");
}

function resetPageScroll() {
  mainWorkspace.scrollTop = 0;
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  window.scrollTo({ top: 0, left: 0, behavior: "auto" });
}

function updateLocationHash(pageId) {
  window.history.replaceState(null, "", `#${pageId}`);
}

function switchPage(pageId) {
  state.page = pageId;
  const content = pageContent[pageId] ?? pageContent.dashboard;
  const selectedJob = jobs.find((job) => job.id === state.selectedId) ?? jobs[0];

  navItems.forEach((item) => item.classList.toggle("active", item.dataset.pageTarget === pageId));
  pages.forEach((page) => page.classList.toggle("active", page.dataset.page === pageId));

  topbarKicker.textContent = content.kicker;
  topbarTitle.textContent = content.title;
  primaryAction.lastChild.textContent = ` ${content.action}`;

  if (pageId === "dashboard") {
    selectJob(state.selectedId);
  } else {
    renderInsight(content, selectedJob);
  }

  resetPageScroll();
  updateLocationHash(pageId);
}

navItems.forEach((item) => {
  item.addEventListener("click", (event) => {
    event.preventDefault();
    switchPage(item.dataset.pageTarget);
  });
});

searchInput.addEventListener("input", (event) => {
  state.query = event.target.value;
  renderJobs();
});

filterContainer.addEventListener("click", (event) => {
  const button = event.target.closest("[data-status]");
  if (!button) return;

  state.status = button.dataset.status;
  filterContainer.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.classList.toggle("active", chip === button);
  });
  renderJobs();
});

runAnalysisButton.addEventListener("click", () => {
  const originalText = runAnalysisButton.textContent;
  runAnalysisButton.textContent = "分析中";
  runAnalysisButton.disabled = true;

  window.setTimeout(() => {
    runAnalysisButton.textContent = originalText;
    runAnalysisButton.disabled = false;
  }, 700);
});

document.querySelector("[data-run-analysis-page]").addEventListener("click", (event) => {
  event.currentTarget.textContent = "报告已更新";
  window.setTimeout(() => {
    event.currentTarget.textContent = "生成最新报告";
  }, 900);
});

document.querySelector("[data-go-analysis]").addEventListener("click", () => switchPage("analysis"));
document.querySelector("[data-go-interview]").addEventListener("click", () => switchPage("interview"));

renderResumePage();
renderAnalysisPage();
renderInterviewPage();
renderReviewPage();
selectJob(state.selectedId);

const initialPage = window.location.hash.replace("#", "");
if (pageContent[initialPage]) {
  switchPage(initialPage);
}
