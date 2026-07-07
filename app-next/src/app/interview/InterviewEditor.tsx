"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Save, Trash2, Wand2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { InterviewQuestion, UpcomingInterview } from "@/types";
import type { InterviewData } from "@/lib/workbench-data";
import { cn } from "@/lib/utils";

interface EditableUpcomingInterview extends UpcomingInterview {
  key: string;
}

interface EditableInterviewQuestion extends InterviewQuestion {
  key: string;
}

interface EditableFocusItem {
  key: string;
  text: string;
}

interface InterviewDraft {
  upcomingInterviews: EditableUpcomingInterview[];
  questions: EditableInterviewQuestion[];
  focusItems: EditableFocusItem[];
}

interface InterviewEditorProps {
  initialData: InterviewData;
  loadError: string | null;
}

type UpcomingField = keyof UpcomingInterview;
type QuestionField = keyof InterviewQuestion;

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function createDraft(data: InterviewData): InterviewDraft {
  return {
    upcomingInterviews: data.upcomingInterviews.map((item, index) => ({
      ...item,
      key: `upcoming-${index}`,
    })),
    questions: data.questions.map((item, index) => ({
      ...item,
      key: `question-${index}`,
    })),
    focusItems: data.focusItems.map((text, index) => ({
      key: `focus-${index}`,
      text,
    })),
  };
}

function draftToPayload(draft: InterviewDraft): InterviewData {
  return {
    upcomingInterviews: draft.upcomingInterviews.map(({ key: _key, ...item }) => item),
    questions: draft.questions.map(({ key: _key, ...item }) => item),
    focusItems: draft.focusItems.map((item) => item.text),
  };
}

export function InterviewEditor({ initialData, loadError }: InterviewEditorProps) {
  const router = useRouter();
  const keyCounter = useRef(0);
  const [displayData, setDisplayData] = useState<InterviewData>(initialData);
  const [draft, setDraft] = useState<InterviewDraft>(() => createDraft(initialData));
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<{ id: string; title: string; company: string }[]>([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [generateNotice, setGenerateNotice] = useState<string | null>(null);

  useEffect(() => {
    setDisplayData(initialData);
    if (!editing) {
      setDraft(createDraft(initialData));
    }
  }, [initialData]);

  useEffect(() => {
    let active = true;
    fetch("/api/jobs")
      .then((response) => response.json())
      .then((data: { jobs?: { id: string; title: string; company: string }[] }) => {
        if (active) setJobs(data.jobs ?? []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function generateInterview() {
    if (!selectedJobId) {
      setGenerateError("请先选择一个岗位");
      return;
    }
    setGenerateError(null);
    setGenerateNotice(null);
    setGenerating(true);
    try {
      const response = await fetch("/api/workbench/interview/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: selectedJobId }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: InterviewData; source?: string; error?: string }
        | null;
      if (!response.ok || !body?.preview) {
        throw new Error(body?.error ?? "AI 生成失败");
      }
      // Preserve the user's own schedule; only replace the generated sections.
      setDraft((current) => ({
        upcomingInterviews: current.upcomingInterviews,
        questions: createDraft(body.preview!).questions,
        focusItems: createDraft(body.preview!).focusItems,
      }));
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

  function nextKey(prefix: string): string {
    keyCounter.current += 1;
    return `${prefix}-new-${keyCounter.current}`;
  }

  function startEditing() {
    setSaveError(null);
    setDraft(createDraft(displayData));
    setEditing(true);
  }

  function cancelEditing() {
    setSaveError(null);
    setDraft(createDraft(displayData));
    setEditing(false);
  }

  function addUpcoming() {
    setDraft((current) => ({
      ...current,
      upcomingInterviews: [
        ...current.upcomingInterviews,
        { key: nextKey("upcoming"), role: "", company: "", time: "", round: "", focus: "" },
      ],
    }));
  }

  function updateUpcoming(index: number, field: UpcomingField, value: string) {
    setDraft((current) => ({
      ...current,
      upcomingInterviews: current.upcomingInterviews.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeUpcoming(index: number) {
    setDraft((current) => ({
      ...current,
      upcomingInterviews: current.upcomingInterviews.filter(
        (_, itemIndex) => itemIndex !== index,
      ),
    }));
  }

  function addQuestion() {
    setDraft((current) => ({
      ...current,
      questions: [
        ...current.questions,
        { key: nextKey("question"), topic: "", question: "", level: "" },
      ],
    }));
  }

  function updateQuestion(index: number, field: QuestionField, value: string) {
    setDraft((current) => ({
      ...current,
      questions: current.questions.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeQuestion(index: number) {
    setDraft((current) => ({
      ...current,
      questions: current.questions.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function addFocusItem() {
    setDraft((current) => ({
      ...current,
      focusItems: [...current.focusItems, { key: nextKey("focus"), text: "" }],
    }));
  }

  function updateFocusItem(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      focusItems: current.focusItems.map((item, itemIndex) =>
        itemIndex === index ? { ...item, text: value } : item,
      ),
    }));
  }

  function removeFocusItem(index: number) {
    setDraft((current) => ({
      ...current,
      focusItems: current.focusItems.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function saveDraft() {
    setSaveError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/workbench/interview", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftToPayload(draft)),
      });
      const payload = (await response.json().catch(() => null)) as
        | (InterviewData & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "保存失败");
      }

      const saved = payload as InterviewData;
      setDisplayData(saved);
      setDraft(createDraft(saved));
      setEditing(false);
      router.refresh();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  const { upcomingInterviews, questions, focusItems } = displayData;

  return (
    <div className="grid gap-4">
      {loadError ? (
        <Card className="border border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
          {loadError}
        </Card>
      ) : null}

      {/* Upcoming */}
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">即将面试</h2>
          <div className="flex flex-wrap justify-end gap-2">
            {editing ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={cancelEditing}
                  disabled={submitting}
                >
                  <X className="h-4 w-4" />
                  取消
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={saveDraft}
                  disabled={submitting}
                  className={cn(submitting && "opacity-70")}
                >
                  <Save className="h-4 w-4" />
                  {submitting ? "保存中..." : "保存"}
                </Button>
              </>
            ) : (
              <>
                <select
                  value={selectedJobId}
                  onChange={(event) => setSelectedJobId(event.target.value)}
                  disabled={generating}
                  aria-label="选择用于生成面试题的岗位"
                  className="h-9 rounded-control border border-border bg-white px-2 text-[13px] text-ink outline-none transition-colors focus-visible:border-primary/55"
                >
                  <option value="">选择岗位…</option>
                  {jobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.company}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={generateInterview}
                  disabled={generating || !selectedJobId}
                  className={cn(generating && "opacity-70")}
                >
                  {generating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4" />
                  )}
                  {generating ? "生成中..." : "AI 生成"}
                </Button>
                <Button type="button" variant="secondary" onClick={startEditing}>
                  <Pencil className="h-4 w-4" />
                  编辑
                </Button>
              </>
            )}
          </div>
        </div>

        {saveError ? (
          <p className="m-0 mt-3 rounded-control bg-danger-soft px-3 py-2 text-[13px] font-[600] text-danger">
            {saveError}
          </p>
        ) : null}

        {generateError ? (
          <p className="m-0 mt-3 rounded-control bg-danger-soft px-3 py-2 text-[13px] font-[600] text-danger">
            {generateError}
          </p>
        ) : null}

        {generateNotice ? (
          <p className="m-0 mt-3 rounded-control bg-surface-soft px-3 py-2 text-[13px] font-[600] text-ink-muted">
            {generateNotice}
          </p>
        ) : null}

        {editing ? (
          <div className="mt-3.5 grid gap-3">
            {draft.upcomingInterviews.map((item, index) => (
              <div
                key={item.key}
                className="grid gap-2.5 rounded-panel border border-border p-3"
              >
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`upcoming-company-${item.key}`}>
                      公司
                    </label>
                    <Input
                      id={`upcoming-company-${item.key}`}
                      value={item.company}
                      onChange={(event) => updateUpcoming(index, "company", event.target.value)}
                      placeholder="云端智能"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeUpcoming(index)}
                      aria-label="删除面试安排"
                      title="删除面试安排"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`upcoming-role-${item.key}`}>
                      岗位
                    </label>
                    <Input
                      id={`upcoming-role-${item.key}`}
                      value={item.role}
                      onChange={(event) => updateUpcoming(index, "role", event.target.value)}
                      placeholder="AI 产品工程实习生"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`upcoming-round-${item.key}`}>
                      轮次
                    </label>
                    <Input
                      id={`upcoming-round-${item.key}`}
                      value={item.round}
                      onChange={(event) => updateUpcoming(index, "round", event.target.value)}
                      placeholder="技术一面"
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <label className={labelClass} htmlFor={`upcoming-time-${item.key}`}>
                    时间
                  </label>
                  <Input
                    id={`upcoming-time-${item.key}`}
                    value={item.time}
                    onChange={(event) => updateUpcoming(index, "time", event.target.value)}
                    placeholder="明天 10:00"
                  />
                </div>
                <div className="grid gap-1.5">
                  <label className={labelClass} htmlFor={`upcoming-focus-${item.key}`}>
                    关注点
                  </label>
                  <textarea
                    id={`upcoming-focus-${item.key}`}
                    value={item.focus}
                    onChange={(event) => updateUpcoming(index, "focus", event.target.value)}
                    rows={2}
                    className={textareaClass}
                    placeholder="围绕 RAG 证据链、Next.js API 和 SQLite 持久化追问。"
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-start">
              <Button type="button" variant="secondary" size="sm" onClick={addUpcoming}>
                <Plus className="h-4 w-4" />
                新增面试
              </Button>
            </div>
          </div>
        ) : (
          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
            {upcomingInterviews.map((item, i) => (
              <div key={i} className="grid gap-2 rounded-panel border border-border-subtle p-3">
                <div className="flex justify-between gap-3">
                  <strong className="text-[13px] leading-5">{item.company}</strong>
                  <span className="text-xs text-ink-muted">
                    {item.role} · {item.round}
                  </span>
                </div>
                <b className="text-lg leading-6 text-primary">{item.time}</b>
                <p className="m-0 text-[13px] leading-[21px] text-ink-muted">{item.focus}</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Question bank */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">AI 面试题</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addQuestion}>
                <Plus className="h-4 w-4" />
                新增题目
              </Button>
            ) : null}
          </div>
          <div className="mt-3.5 grid gap-2.5">
            {editing
              ? draft.questions.map((item, index) => (
                  <div
                    key={item.key}
                    className="grid gap-2.5 rounded-panel border border-border p-3"
                  >
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`question-topic-${item.key}`}>
                          主题
                        </label>
                        <Input
                          id={`question-topic-${item.key}`}
                          value={item.topic}
                          onChange={(event) => updateQuestion(index, "topic", event.target.value)}
                          placeholder="RAG"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`question-level-${item.key}`}>
                          难度
                        </label>
                        <Input
                          id={`question-level-${item.key}`}
                          value={item.level}
                          onChange={(event) => updateQuestion(index, "level", event.target.value)}
                          placeholder="中高"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeQuestion(index)}
                          aria-label="删除题目"
                          title="删除题目"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <label className={labelClass} htmlFor={`question-text-${item.key}`}>
                        题目
                      </label>
                      <textarea
                        id={`question-text-${item.key}`}
                        value={item.question}
                        onChange={(event) => updateQuestion(index, "question", event.target.value)}
                        rows={2}
                        className={textareaClass}
                        placeholder="如何证明一条 AI 建议来自可追溯证据？"
                      />
                    </div>
                  </div>
                ))
              : questions.map((item, i) => (
                  <div key={i} className="grid gap-1.5 rounded-panel border border-border-subtle p-3">
                    <span className="text-xs text-ink-muted">
                      {item.topic} · {item.level}
                    </span>
                    <strong className="text-sm leading-[22px]">{item.question}</strong>
                  </div>
                ))}
          </div>
        </Card>

        {/* Focus points */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">复习重点</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addFocusItem}>
                <Plus className="h-4 w-4" />
                新增重点
              </Button>
            ) : null}
          </div>
          <div className="mt-3.5 grid gap-2.5">
            {editing
              ? draft.focusItems.map((item, index) => (
                  <div key={item.key} className="grid grid-cols-[1fr_auto] gap-2">
                    <Input
                      value={item.text}
                      onChange={(event) => updateFocusItem(index, event.target.value)}
                      placeholder="复习事务保存"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFocusItem(index)}
                      aria-label="删除复习重点"
                      title="删除复习重点"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))
              : focusItems.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-panel border border-border-subtle bg-gradient-to-r from-ai-soft to-white p-3 text-[13px] font-[650] leading-[21px] text-ai"
                  >
                    {item}
                  </div>
                ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
