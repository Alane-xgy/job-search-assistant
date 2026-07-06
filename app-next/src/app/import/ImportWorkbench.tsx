"use client";

import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { FileText, Loader2, Sparkles, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { ProjectExperience, ReviewQuestion, ReviewRecord } from "@/types";
import type { ResumeData } from "@/lib/resume-data";
import type { ReviewData } from "@/lib/workbench-data";
import type {
  JobParsePreview,
  ResumeParsePreview,
  ReviewParsePreview,
} from "@/lib/parse-data";
import {
  jobPreviewToInput,
  mergeResumePreview,
  mergeReviewPreview,
} from "@/lib/parse-data";
import { cn } from "@/lib/utils";

type TabId = "resume" | "jd" | "interview";

const tabs: { id: TabId; label: string; icon: typeof FileText }[] = [
  { id: "resume", label: "简历导入", icon: FileText },
  { id: "jd", label: "JD 导入", icon: Sparkles },
  { id: "interview", label: "面试记录导入", icon: Upload },
];

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function Notice({ tone, children }: { tone: "error" | "success"; children: ReactNode }) {
  return (
    <p
      className={cn(
        "m-0 rounded-control px-3 py-2 text-[13px] font-[600]",
        tone === "error" ? "bg-danger-soft text-danger" : "bg-success-soft text-success",
      )}
    >
      {children}
    </p>
  );
}

export function ImportWorkbench() {
  const [tab, setTab] = useState<TabId>("resume");

  return (
    <div className="grid gap-4">
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h2 className="m-0 text-[18px] font-[650] leading-[26px]">上传解析</h2>
            <Badge variant="ai">Import</Badge>
          </div>
        </div>
        <p className="m-0 mt-2 text-[13px] leading-[21px] text-ink-muted">
          上传或粘贴内容，解析出结构化预览。确认前可以逐条编辑，确认后追加到现有数据，不会覆盖已有内容。
        </p>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {tabs.map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-2 rounded-control px-3.5 text-[13px] font-semibold transition-colors",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-ink-muted hover:bg-surface-soft hover:text-ink",
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </Card>

      {tab === "resume" ? <ResumeImportPanel /> : null}
      {tab === "jd" ? <JdImportPanel /> : null}
      {tab === "interview" ? <InterviewImportPanel /> : null}
    </div>
  );
}

// ---- Resume import ----

function ResumeImportPanel() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ResumeParsePreview | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function parseText() {
    setError(null);
    setSuccess(null);
    setParsing(true);
    try {
      const response = await fetch("/api/import/resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: ResumeParsePreview; error?: string }
        | null;
      if (!response.ok || !body?.preview) {
        throw new Error(body?.error ?? "解析失败");
      }
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "解析失败");
    } finally {
      setParsing(false);
    }
  }

  async function parseFile(file: File) {
    setError(null);
    setSuccess(null);
    setParsing(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/import/resume", { method: "POST", body: form });
      const body = (await response.json().catch(() => null)) as
        | { preview?: ResumeParsePreview; error?: string }
        | null;
      if (!response.ok || !body?.preview) {
        throw new Error(body?.error ?? "PDF 解析失败");
      }
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF 解析失败");
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function updateProjectField(index: number, field: keyof ProjectExperience, value: string) {
    setPreview((current) => {
      if (!current) return current;
      return {
        ...current,
        projectExperiences: current.projectExperiences.map((item, itemIndex) =>
          itemIndex === index
            ? { ...item, [field]: field === "tags" ? value.split(/[,，]/).map((t) => t.trim()).filter(Boolean) : value }
            : item,
        ),
      };
    });
  }

  function removeProject(index: number) {
    setPreview((current) =>
      current
        ? {
            ...current,
            projectExperiences: current.projectExperiences.filter((_, i) => i !== index),
          }
        : current,
    );
  }

  function updateSkills(value: string) {
    setPreview((current) =>
      current
        ? { ...current, skillTags: value.split(/[,，]/).map((t) => t.trim()).filter(Boolean) }
        : current,
    );
  }

  async function confirmAppend() {
    if (!preview) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const currentResponse = await fetch("/api/resume");
      if (!currentResponse.ok) throw new Error("读取现有简历失败");
      const current = (await currentResponse.json()) as ResumeData;

      const merged = mergeResumePreview(current, preview);
      const saveResponse = await fetch("/api/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(merged),
      });
      const saveBody = (await saveResponse.json().catch(() => null)) as
        | (ResumeData & { error?: string })
        | null;
      if (!saveResponse.ok) throw new Error(saveBody?.error ?? "保存失败");

      setPreview(null);
      setText("");
      setSuccess(
        `已追加 ${preview.projectExperiences.length} 条项目经历、${preview.skillTags.length} 个技能标签到简历库。`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="grid gap-3.5 p-[18px]">
      <h3 className="m-0 text-base font-[650] leading-6">简历文本或 PDF</h3>

      <div className="grid gap-1.5">
        <label className={labelClass} htmlFor="resume-import-text">
          粘贴简历文本
        </label>
        <textarea
          id="resume-import-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          className={textareaClass}
          placeholder={"技能：TypeScript, React, Prisma\n项目经历\nAI 求职助手\n- 用 Next.js 打通简历持久化"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="primary" onClick={parseText} disabled={parsing || saving || !text.trim()}>
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {parsing ? "解析中..." : "解析文本"}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void parseFile(file);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={parsing || saving}
        >
          <Upload className="h-4 w-4" />
          上传 PDF
        </Button>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {success ? <Notice tone="success">{success}</Notice> : null}

      {preview ? (
        <div className="grid gap-3 rounded-control border border-border bg-white p-3.5">
          <div className="flex items-center justify-between">
            <strong className="text-sm">解析预览（可编辑）</strong>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview(null)}>
              <X className="h-4 w-4" />
              放弃
            </Button>
          </div>

          <div className="grid gap-1.5">
            <label className={labelClass} htmlFor="resume-import-skills">
              技能标签（逗号分隔）
            </label>
            <Input
              id="resume-import-skills"
              value={preview.skillTags.join(", ")}
              onChange={(event) => updateSkills(event.target.value)}
              placeholder="TypeScript, React"
            />
          </div>

          <div className="grid gap-2">
            <span className={labelClass}>项目经历</span>
            {preview.projectExperiences.length === 0 ? (
              <div className="rounded-control border border-dashed border-border bg-surface-soft px-3 py-4 text-center text-[13px] text-ink-muted">
                未解析出项目经历
              </div>
            ) : null}
            {preview.projectExperiences.map((item, index) => (
              <div key={index} className="grid gap-2 rounded-control border border-border-subtle p-3">
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <Input
                    value={item.title}
                    onChange={(event) => updateProjectField(index, "title", event.target.value)}
                    placeholder="项目名称"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => removeProject(index)}
                    aria-label="删除该项目"
                    title="删除该项目"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <textarea
                  value={item.detail}
                  onChange={(event) => updateProjectField(index, "detail", event.target.value)}
                  rows={2}
                  className={textareaClass}
                  placeholder="项目描述"
                />
                <Input
                  value={item.tags.join(", ")}
                  onChange={(event) => updateProjectField(index, "tags", event.target.value)}
                  placeholder="标签（逗号分隔）"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="primary" onClick={confirmAppend} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "追加中..." : "确认追加到简历库"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

// ---- JD import ----

function JdImportPanel() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<JobParsePreview | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function parseText() {
    setError(null);
    setSuccess(null);
    setParsing(true);
    try {
      const response = await fetch("/api/import/jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: JobParsePreview; error?: string }
        | null;
      if (!response.ok || !body?.preview) throw new Error(body?.error ?? "解析失败");
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "解析失败");
    } finally {
      setParsing(false);
    }
  }

  function updateField(field: keyof JobParsePreview, value: string) {
    setPreview((current) => (current ? { ...current, [field]: value } : current));
  }

  async function confirmAppend() {
    if (!preview) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const response = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(jobPreviewToInput(preview)),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(body?.error ?? "创建岗位失败");

      setPreview(null);
      setText("");
      setSuccess("已根据 JD 新增一个岗位到岗位追踪。");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "创建岗位失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="grid gap-3.5 p-[18px]">
      <h3 className="m-0 text-base font-[650] leading-6">粘贴职位描述</h3>

      <div className="grid gap-1.5">
        <label className={labelClass} htmlFor="jd-import-text">
          JD 文本
        </label>
        <textarea
          id="jd-import-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          className={textareaClass}
          placeholder={"职位：AI 产品实习生\n公司：云端智能\n城市：上海\n负责 RAG 证据链设计与落地。"}
        />
      </div>

      <div>
        <Button type="button" variant="primary" onClick={parseText} disabled={parsing || saving || !text.trim()}>
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {parsing ? "解析中..." : "解析 JD"}
        </Button>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {success ? <Notice tone="success">{success}</Notice> : null}

      {preview ? (
        <div className="grid gap-3 rounded-control border border-border bg-white p-3.5">
          <div className="flex items-center justify-between">
            <strong className="text-sm">解析预览（可编辑）</strong>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview(null)}>
              <X className="h-4 w-4" />
              放弃
            </Button>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <label className={labelClass} htmlFor="jd-title">职位名称</label>
              <Input id="jd-title" value={preview.title} onChange={(event) => updateField("title", event.target.value)} placeholder="职位名称" />
            </div>
            <div className="grid gap-1.5">
              <label className={labelClass} htmlFor="jd-company">公司</label>
              <Input id="jd-company" value={preview.company} onChange={(event) => updateField("company", event.target.value)} placeholder="公司" />
            </div>
            <div className="grid gap-1.5">
              <label className={labelClass} htmlFor="jd-city">城市</label>
              <Input id="jd-city" value={preview.city} onChange={(event) => updateField("city", event.target.value)} placeholder="城市" />
            </div>
          </div>
          <div className="grid gap-1.5">
            <label className={labelClass} htmlFor="jd-detail">JD 全文</label>
            <textarea
              id="jd-detail"
              value={preview.jd}
              onChange={(event) => updateField("jd", event.target.value)}
              rows={5}
              className={textareaClass}
              placeholder="职位描述全文"
            />
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="primary" onClick={confirmAppend} disabled={saving || !preview.title.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "创建中..." : "确认新增岗位"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

// ---- Interview record import ----

function InterviewImportPanel() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<ReviewParsePreview | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function parseText() {
    setError(null);
    setSuccess(null);
    setParsing(true);
    try {
      const response = await fetch("/api/import/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: ReviewParsePreview; error?: string }
        | null;
      if (!response.ok || !body?.preview) throw new Error(body?.error ?? "解析失败");
      setPreview(body.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "解析失败");
    } finally {
      setParsing(false);
    }
  }

  function updateRecord(index: number, field: keyof ReviewRecord, value: string) {
    setPreview((current) =>
      current
        ? {
            ...current,
            records: current.records.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
          }
        : current,
    );
  }

  function removeRecord(index: number) {
    setPreview((current) =>
      current ? { ...current, records: current.records.filter((_, i) => i !== index) } : current,
    );
  }

  function updateQuestion(index: number, field: keyof ReviewQuestion, value: string) {
    setPreview((current) =>
      current
        ? {
            ...current,
            questions: current.questions.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
          }
        : current,
    );
  }

  function removeQuestion(index: number) {
    setPreview((current) =>
      current ? { ...current, questions: current.questions.filter((_, i) => i !== index) } : current,
    );
  }

  async function confirmAppend() {
    if (!preview) return;
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const currentResponse = await fetch("/api/workbench");
      if (!currentResponse.ok) throw new Error("读取现有复盘数据失败");
      const current = (await currentResponse.json()) as { review: ReviewData };

      const merged = mergeReviewPreview(current.review, preview);
      const saveResponse = await fetch("/api/workbench/review", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(merged),
      });
      const saveBody = (await saveResponse.json().catch(() => null)) as { error?: string } | null;
      if (!saveResponse.ok) throw new Error(saveBody?.error ?? "保存失败");

      setPreview(null);
      setText("");
      setSuccess(
        `已追加 ${preview.records.length} 条面试记录、${preview.questions.length} 个问题到复盘。`,
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="grid gap-3.5 p-[18px]">
      <h3 className="m-0 text-base font-[650] leading-6">粘贴面试记录</h3>

      <div className="grid gap-1.5">
        <label className={labelClass} htmlFor="interview-import-text">
          面试记录文本
        </label>
        <textarea
          id="interview-import-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={8}
          className={textareaClass}
          placeholder={"公司：云端智能\n岗位：AI 产品实习生\nQ: 你如何保证证据可追溯？\n谈谈你遇到的项目难点？"}
        />
      </div>

      <div>
        <Button type="button" variant="primary" onClick={parseText} disabled={parsing || saving || !text.trim()}>
          {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {parsing ? "解析中..." : "解析记录"}
        </Button>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}
      {success ? <Notice tone="success">{success}</Notice> : null}

      {preview ? (
        <div className="grid gap-3 rounded-control border border-border bg-white p-3.5">
          <div className="flex items-center justify-between">
            <strong className="text-sm">解析预览（可编辑）</strong>
            <Button type="button" variant="ghost" size="sm" onClick={() => setPreview(null)}>
              <X className="h-4 w-4" />
              放弃
            </Button>
          </div>

          <div className="grid gap-2">
            <span className={labelClass}>面试记录</span>
            {preview.records.length === 0 ? (
              <div className="rounded-control border border-dashed border-border bg-surface-soft px-3 py-4 text-center text-[13px] text-ink-muted">
                未解析出面试记录
              </div>
            ) : null}
            {preview.records.map((item, index) => (
              <div key={index} className="grid gap-2 rounded-control border border-border-subtle p-3">
                <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                  <Input value={item.company} onChange={(event) => updateRecord(index, "company", event.target.value)} placeholder="公司" />
                  <Input value={item.role} onChange={(event) => updateRecord(index, "role", event.target.value)} placeholder="岗位" />
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeRecord(index)} aria-label="删除该记录" title="删除该记录">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Input value={item.round} onChange={(event) => updateRecord(index, "round", event.target.value)} placeholder="轮次" />
                  <Input value={item.result} onChange={(event) => updateRecord(index, "result", event.target.value)} placeholder="结果" />
                </div>
                <textarea
                  value={item.issue}
                  onChange={(event) => updateRecord(index, "issue", event.target.value)}
                  rows={2}
                  className={textareaClass}
                  placeholder="待复盘问题"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-2">
            <span className={labelClass}>问题回顾</span>
            {preview.questions.length === 0 ? (
              <div className="rounded-control border border-dashed border-border bg-surface-soft px-3 py-4 text-center text-[13px] text-ink-muted">
                未解析出问题
              </div>
            ) : null}
            {preview.questions.map((item, index) => (
              <div key={index} className="grid grid-cols-[160px_1fr_auto] gap-2">
                <Input value={item.topic} onChange={(event) => updateQuestion(index, "topic", event.target.value)} placeholder="主题" />
                <Input value={item.question} onChange={(event) => updateQuestion(index, "question", event.target.value)} placeholder="问题" />
                <Button type="button" variant="ghost" size="icon" onClick={() => removeQuestion(index)} aria-label="删除该问题" title="删除该问题">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="primary" onClick={confirmAppend} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {saving ? "追加中..." : "确认追加到复盘"}
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
