"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Save, Trash2, Wand2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ImprovementItem, ReviewQuestion, ReviewRecord } from "@/types";
import type { ReviewData } from "@/lib/workbench-data";
import { cn } from "@/lib/utils";

interface EditableReviewRecord extends ReviewRecord {
  key: string;
}

interface EditableReviewQuestion extends ReviewQuestion {
  key: string;
}

interface EditableImprovementItem extends ImprovementItem {
  key: string;
}

interface ReviewDraft {
  records: EditableReviewRecord[];
  questions: EditableReviewQuestion[];
  improvementPlan: EditableImprovementItem[];
}

interface ReviewEditorProps {
  initialData: ReviewData;
  loadError: string | null;
}

type RecordField = keyof ReviewRecord;
type QuestionField = keyof ReviewQuestion;
type ImprovementField = keyof ImprovementItem;

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function createDraft(data: ReviewData): ReviewDraft {
  return {
    records: data.records.map((item, index) => ({
      ...item,
      key: `record-${index}`,
    })),
    questions: data.questions.map((item, index) => ({
      ...item,
      key: `question-${index}`,
    })),
    improvementPlan: data.improvementPlan.map((item, index) => ({
      ...item,
      key: `improvement-${index}`,
    })),
  };
}

function draftToPayload(draft: ReviewDraft): ReviewData {
  return {
    records: draft.records.map(({ key: _key, ...item }) => item),
    questions: draft.questions.map(({ key: _key, ...item }) => item),
    improvementPlan: draft.improvementPlan.map(({ key: _key, ...item }) => item),
  };
}

export function ReviewEditor({ initialData, loadError }: ReviewEditorProps) {
  const router = useRouter();
  const keyCounter = useRef(0);
  const [displayData, setDisplayData] = useState<ReviewData>(initialData);
  const [draft, setDraft] = useState<ReviewDraft>(() => createDraft(initialData));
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

  async function generateReview() {
    if (!selectedJobId) {
      setGenerateError("请先选择一个岗位");
      return;
    }
    setGenerateError(null);
    setGenerateNotice(null);
    setGenerating(true);
    try {
      const response = await fetch("/api/workbench/review/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: selectedJobId }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: ReviewData; source?: string; error?: string }
        | null;
      if (!response.ok || !body?.preview) {
        throw new Error(body?.error ?? "AI 生成失败");
      }
      // Preserve the user's own interview records; only replace generated sections.
      const generated = createDraft(body.preview);
      setDraft((current) => ({
        records: current.records,
        questions: generated.questions,
        improvementPlan: generated.improvementPlan,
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

  function addRecord() {
    setDraft((current) => ({
      ...current,
      records: [
        ...current.records,
        {
          key: nextKey("record"),
          company: "",
          role: "",
          round: "",
          result: "",
          score: "",
          issue: "",
        },
      ],
    }));
  }

  function updateRecord(index: number, field: RecordField, value: string) {
    setDraft((current) => ({
      ...current,
      records: current.records.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeRecord(index: number) {
    setDraft((current) => ({
      ...current,
      records: current.records.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function addQuestion() {
    setDraft((current) => ({
      ...current,
      questions: [
        ...current.questions,
        { key: nextKey("question"), topic: "", question: "" },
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

  function addImprovement() {
    setDraft((current) => ({
      ...current,
      improvementPlan: [
        ...current.improvementPlan,
        { key: nextKey("improvement"), title: "", detail: "", status: "" },
      ],
    }));
  }

  function updateImprovement(index: number, field: ImprovementField, value: string) {
    setDraft((current) => ({
      ...current,
      improvementPlan: current.improvementPlan.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeImprovement(index: number) {
    setDraft((current) => ({
      ...current,
      improvementPlan: current.improvementPlan.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function saveDraft() {
    setSaveError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/workbench/review", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftToPayload(draft)),
      });
      const payload = (await response.json().catch(() => null)) as
        | (ReviewData & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "保存失败");
      }

      const saved = payload as ReviewData;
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

  const { records, questions, improvementPlan } = displayData;

  return (
    <div className="grid gap-4">
      {loadError ? (
        <Card className="border border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
          {loadError}
        </Card>
      ) : null}

      {/* Records table */}
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">面试记录</h2>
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
              <Button type="button" variant="secondary" onClick={startEditing}>
                <Pencil className="h-4 w-4" />
                编辑
              </Button>
            )}
          </div>
        </div>

        {saveError ? (
          <p className="m-0 mt-3 rounded-control bg-danger-soft px-3 py-2 text-[13px] font-[600] text-danger">
            {saveError}
          </p>
        ) : null}

        {editing ? (
          <div className="mt-3.5 grid gap-3">
            {draft.records.map((item, index) => (
              <div
                key={item.key}
                className="grid gap-2.5 rounded-panel border border-border p-3"
              >
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`record-company-${item.key}`}>
                      公司
                    </label>
                    <Input
                      id={`record-company-${item.key}`}
                      value={item.company}
                      onChange={(event) => updateRecord(index, "company", event.target.value)}
                      placeholder="云端智能"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRecord(index)}
                      aria-label="删除面试记录"
                      title="删除面试记录"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`record-role-${item.key}`}>
                      岗位
                    </label>
                    <Input
                      id={`record-role-${item.key}`}
                      value={item.role}
                      onChange={(event) => updateRecord(index, "role", event.target.value)}
                      placeholder="AI 产品工程实习生"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`record-round-${item.key}`}>
                      轮次
                    </label>
                    <Input
                      id={`record-round-${item.key}`}
                      value={item.round}
                      onChange={(event) => updateRecord(index, "round", event.target.value)}
                      placeholder="技术一面"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`record-result-${item.key}`}>
                      结果
                    </label>
                    <Input
                      id={`record-result-${item.key}`}
                      value={item.result}
                      onChange={(event) => updateRecord(index, "result", event.target.value)}
                      placeholder="待反馈"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`record-score-${item.key}`}>
                      评分
                    </label>
                    <Input
                      id={`record-score-${item.key}`}
                      value={item.score}
                      onChange={(event) => updateRecord(index, "score", event.target.value)}
                      placeholder="A-"
                    />
                  </div>
                </div>
                <div className="grid gap-1.5">
                  <label className={labelClass} htmlFor={`record-issue-${item.key}`}>
                    主要缺口
                  </label>
                  <textarea
                    id={`record-issue-${item.key}`}
                    value={item.issue}
                    onChange={(event) => updateRecord(index, "issue", event.target.value)}
                    rows={2}
                    className={textareaClass}
                    placeholder="需要把事务保存和证据链解释得更短。"
                  />
                </div>
              </div>
            ))}
            <div className="flex justify-start">
              <Button type="button" variant="secondary" size="sm" onClick={addRecord}>
                <Plus className="h-4 w-4" />
                新增记录
              </Button>
            </div>
          </div>
        ) : (
          <Table className="mt-3.5">
            <TableHeader>
              <TableRow>
                <TableHead>公司</TableHead>
                <TableHead>岗位</TableHead>
                <TableHead>轮次</TableHead>
                <TableHead>结果</TableHead>
                <TableHead>主要缺口</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((item, i) => (
                <TableRow key={i}>
                  <TableCell className="font-[650] text-ink">{item.company}</TableCell>
                  <TableCell>{item.role}</TableCell>
                  <TableCell>{item.round}</TableCell>
                  <TableCell>
                    {item.result} · {item.score}
                  </TableCell>
                  <TableCell>{item.issue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Question review */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">问题回顾</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addQuestion}>
                <Plus className="h-4 w-4" />
                新增问题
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
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`review-question-topic-${item.key}`}>
                          主题
                        </label>
                        <Input
                          id={`review-question-topic-${item.key}`}
                          value={item.topic}
                          onChange={(event) => updateQuestion(index, "topic", event.target.value)}
                          placeholder="系统设计"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeQuestion(index)}
                          aria-label="删除问题"
                          title="删除问题"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <label className={labelClass} htmlFor={`review-question-text-${item.key}`}>
                        问题
                      </label>
                      <textarea
                        id={`review-question-text-${item.key}`}
                        value={item.question}
                        onChange={(event) => updateQuestion(index, "question", event.target.value)}
                        rows={2}
                        className={textareaClass}
                        placeholder="如果多个页面同时编辑 Workbench 数据，如何避免互相覆盖？"
                      />
                    </div>
                  </div>
                ))
              : questions.map((item, i) => (
                  <div key={i} className="grid gap-1.5 rounded-panel bg-surface-soft p-3">
                    <span className="text-xs text-ink-muted">{item.topic}</span>
                    <strong className="text-sm leading-[22px]">{item.question}</strong>
                  </div>
                ))}
          </div>
        </Card>

        {/* Improvement plan */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">改进计划</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addImprovement}>
                <Plus className="h-4 w-4" />
                新增计划
              </Button>
            ) : null}
          </div>
          <div className="mt-3.5 grid gap-2.5">
            {editing
              ? draft.improvementPlan.map((item, index) => (
                  <div
                    key={item.key}
                    className="grid gap-2.5 rounded-panel border border-border p-3"
                  >
                    <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`improvement-title-${item.key}`}>
                          标题
                        </label>
                        <Input
                          id={`improvement-title-${item.key}`}
                          value={item.title}
                          onChange={(event) => updateImprovement(index, "title", event.target.value)}
                          placeholder="压缩项目讲述"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`improvement-status-${item.key}`}>
                          状态
                        </label>
                        <Input
                          id={`improvement-status-${item.key}`}
                          value={item.status}
                          onChange={(event) =>
                            updateImprovement(index, "status", event.target.value)
                          }
                          placeholder="进行中"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeImprovement(index)}
                          aria-label="删除改进计划"
                          title="删除改进计划"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-1.5">
                      <label className={labelClass} htmlFor={`improvement-detail-${item.key}`}>
                        详情
                      </label>
                      <textarea
                        id={`improvement-detail-${item.key}`}
                        value={item.detail}
                        onChange={(event) => updateImprovement(index, "detail", event.target.value)}
                        rows={2}
                        className={textareaClass}
                        placeholder="用 90 秒说明问题、方案、验证和结果。"
                      />
                    </div>
                  </div>
                ))
              : improvementPlan.map((item, i) => (
                  <div
                    key={i}
                    className="grid gap-1.5 rounded-panel border border-border-subtle p-3"
                  >
                    <span className="justify-self-start rounded-chip bg-warning-soft px-2 py-1 text-[11px] font-bold text-[#9a5b00]">
                      {item.status}
                    </span>
                    <strong className="text-sm leading-[22px]">{item.title}</strong>
                    <p className="m-0 text-[13px] leading-[21px] text-ink-muted">{item.detail}</p>
                  </div>
                ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
