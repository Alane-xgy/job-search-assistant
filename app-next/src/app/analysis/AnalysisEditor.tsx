"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pencil, Plus, Save, Trash2, Wand2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { ScoreRing } from "@/components/app/ScoreRing";
import { EvidenceMap } from "@/components/app/EvidenceMap";
import type { AnalysisCitation, AnalysisKeyword } from "@/types";
import type { AnalysisData } from "@/lib/workbench-data";
import { cn } from "@/lib/utils";

interface EditableKeyword extends AnalysisKeyword {
  key: string;
  scoreText: string;
}

interface EditableTextItem {
  key: string;
  text: string;
}

interface EditableCitation extends AnalysisCitation {
  key: string;
}

interface AnalysisDraft {
  keywords: EditableKeyword[];
  recommendations: EditableTextItem[];
  citations: EditableCitation[];
}

interface AnalysisEditorProps {
  initialData: AnalysisData;
  loadError: string | null;
}

type KeywordField = "label" | "weight" | "scoreText";
type CitationField = keyof AnalysisCitation;

const labelClass = "text-xs font-[600] text-ink-muted";
const textareaClass =
  "w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white";

function createDraft(data: AnalysisData): AnalysisDraft {
  return {
    keywords: data.keywords.map((item, index) => ({
      ...item,
      key: `keyword-${index}`,
      scoreText: String(item.score),
    })),
    recommendations: data.recommendations.map((text, index) => ({
      key: `recommendation-${index}`,
      text,
    })),
    citations: data.citations.map((item, index) => ({
      ...item,
      key: `citation-${index}`,
    })),
  };
}

function draftToPayload(draft: AnalysisDraft): AnalysisData {
  return {
    keywords: draft.keywords.map(({ key: _key, scoreText, ...item }) => ({
      ...item,
      score: Number.parseInt(scoreText, 10) || 0,
    })),
    recommendations: draft.recommendations.map((item) => item.text),
    citations: draft.citations.map(({ key: _key, ...item }) => item),
  };
}

export function AnalysisEditor({ initialData, loadError }: AnalysisEditorProps) {
  const router = useRouter();
  const keyCounter = useRef(0);
  const [displayData, setDisplayData] = useState<AnalysisData>(initialData);
  const [draft, setDraft] = useState<AnalysisDraft>(() => createDraft(initialData));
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

  async function generateAnalysis() {
    if (!selectedJobId) {
      setGenerateError("请先选择一个岗位");
      return;
    }
    setGenerateError(null);
    setGenerateNotice(null);
    setGenerating(true);
    try {
      const response = await fetch("/api/workbench/analysis/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: selectedJobId }),
      });
      const body = (await response.json().catch(() => null)) as
        | { preview?: AnalysisData; source?: string; error?: string }
        | null;
      if (!response.ok || !body?.preview) {
        throw new Error(body?.error ?? "AI 生成失败");
      }
      // Load into the draft and enter edit mode so the user confirms before save.
      setDraft(createDraft(body.preview));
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

  function addKeyword() {
    setDraft((current) => ({
      ...current,
      keywords: [
        ...current.keywords,
        { key: nextKey("keyword"), label: "", weight: "", score: 0, scoreText: "0" },
      ],
    }));
  }

  function updateKeyword(index: number, field: KeywordField, value: string) {
    setDraft((current) => ({
      ...current,
      keywords: current.keywords.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeKeyword(index: number) {
    setDraft((current) => ({
      ...current,
      keywords: current.keywords.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function addRecommendation() {
    setDraft((current) => ({
      ...current,
      recommendations: [
        ...current.recommendations,
        { key: nextKey("recommendation"), text: "" },
      ],
    }));
  }

  function updateRecommendation(index: number, value: string) {
    setDraft((current) => ({
      ...current,
      recommendations: current.recommendations.map((item, itemIndex) =>
        itemIndex === index ? { ...item, text: value } : item,
      ),
    }));
  }

  function removeRecommendation(index: number) {
    setDraft((current) => ({
      ...current,
      recommendations: current.recommendations.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  function addCitation() {
    setDraft((current) => ({
      ...current,
      citations: [
        ...current.citations,
        { key: nextKey("citation"), source: "", quote: "", reason: "" },
      ],
    }));
  }

  function updateCitation(index: number, field: CitationField, value: string) {
    setDraft((current) => ({
      ...current,
      citations: current.citations.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  }

  function removeCitation(index: number) {
    setDraft((current) => ({
      ...current,
      citations: current.citations.filter((_, itemIndex) => itemIndex !== index),
    }));
  }

  async function saveDraft() {
    setSaveError(null);
    setSubmitting(true);

    try {
      const response = await fetch("/api/workbench/analysis", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draftToPayload(draft)),
      });
      const payload = (await response.json().catch(() => null)) as
        | (AnalysisData & { error?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.error ?? "保存失败");
      }

      const saved = payload as AnalysisData;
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

  const { keywords, recommendations, citations } = displayData;

  return (
    <div className="grid gap-4">
      {loadError ? (
        <Card className="border border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
          {loadError}
        </Card>
      ) : null}

      {/* Report header */}
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[18px] font-[650] leading-[26px]">岗位匹配报告</h2>
              <Badge variant="ai">RAG</Badge>
            </div>
            <p className="m-0 mt-2 max-w-[520px] text-[13px] leading-[21px] text-ink-muted">
              AI 应用方向的匹配度最高，核心证据集中在 RAG、可信输出和项目闭环。
            </p>
            <EvidenceMap />
          </div>
          <div className="flex items-center gap-4">
            <ScoreRing score={88} />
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
                    aria-label="选择用于生成分析的岗位"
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
                    onClick={generateAnalysis}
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
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Keywords */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">岗位关键词覆盖</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addKeyword}>
                <Plus className="h-4 w-4" />
                新增关键词
              </Button>
            ) : null}
          </div>
          <div className="mt-3.5 grid gap-2.5">
            {editing
              ? draft.keywords.map((item, index) => (
                  <div
                    key={item.key}
                    className="grid gap-2.5 rounded-panel border border-border p-3"
                  >
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`keyword-label-${item.key}`}>
                          关键词
                        </label>
                        <Input
                          id={`keyword-label-${item.key}`}
                          value={item.label}
                          onChange={(event) => updateKeyword(index, "label", event.target.value)}
                          placeholder="RAG"
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeKeyword(index)}
                          aria-label="删除关键词"
                          title="删除关键词"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`keyword-weight-${item.key}`}>
                          权重
                        </label>
                        <Input
                          id={`keyword-weight-${item.key}`}
                          value={item.weight}
                          onChange={(event) => updateKeyword(index, "weight", event.target.value)}
                          placeholder="核心"
                        />
                      </div>
                      <div className="grid gap-1.5">
                        <label className={labelClass} htmlFor={`keyword-score-${item.key}`}>
                          匹配分 (0-100)
                        </label>
                        <Input
                          id={`keyword-score-${item.key}`}
                          type="number"
                          min={0}
                          max={100}
                          value={item.scoreText}
                          onChange={(event) =>
                            updateKeyword(index, "scoreText", event.target.value)
                          }
                          placeholder="90"
                        />
                      </div>
                    </div>
                  </div>
                ))
              : keywords.map((item) => (
                  <div
                    key={item.label}
                    className="grid gap-2.5 rounded-panel border border-border-subtle p-3"
                  >
                    <div className="flex justify-between gap-3">
                      <strong className="text-[13px] leading-5">{item.label}</strong>
                      <span className="text-xs text-ink-muted">{item.weight}</span>
                    </div>
                    <Progress value={item.score} />
                  </div>
                ))}
          </div>
        </Card>

        {/* Recommendations */}
        <Card className="p-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="m-0 text-base font-[650] leading-6">简历优化建议</h3>
            {editing ? (
              <Button type="button" variant="secondary" size="sm" onClick={addRecommendation}>
                <Plus className="h-4 w-4" />
                新增建议
              </Button>
            ) : null}
          </div>
          <div className="mt-3.5 grid gap-2.5">
            {editing
              ? draft.recommendations.map((item, index) => (
                  <div key={item.key} className="grid grid-cols-[1fr_auto] gap-2">
                    <textarea
                      value={item.text}
                      onChange={(event) => updateRecommendation(index, event.target.value)}
                      rows={2}
                      className={textareaClass}
                      placeholder="补充可验证的量化结果"
                    />
                    <div className="flex items-start">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeRecommendation(index)}
                        aria-label="删除建议"
                        title="删除建议"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))
              : recommendations.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-panel border border-border-subtle p-3 text-[13px] leading-[21px] text-ink-muted"
                  >
                    {item}
                  </div>
                ))}
          </div>
        </Card>
      </div>

      {/* Citations */}
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="m-0 text-base font-[650] leading-6">引用来源</h3>
          {editing ? (
            <Button type="button" variant="secondary" size="sm" onClick={addCitation}>
              <Plus className="h-4 w-4" />
              新增引用
            </Button>
          ) : null}
        </div>
        <div className="mt-3.5 grid gap-2.5">
          {editing
            ? draft.citations.map((item, index) => (
                <div key={item.key} className="grid gap-2.5 rounded-panel border border-border p-3">
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <div className="grid gap-1.5">
                      <label className={labelClass} htmlFor={`citation-source-${item.key}`}>
                        来源
                      </label>
                      <Input
                        id={`citation-source-${item.key}`}
                        value={item.source}
                        onChange={(event) => updateCitation(index, "source", event.target.value)}
                        placeholder="项目经历 · AI 求职助手"
                      />
                    </div>
                    <div className="flex items-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeCitation(index)}
                        aria-label="删除引用"
                        title="删除引用"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`citation-reason-${item.key}`}>
                      关联理由
                    </label>
                    <Input
                      id={`citation-reason-${item.key}`}
                      value={item.reason}
                      onChange={(event) => updateCitation(index, "reason", event.target.value)}
                      placeholder="直接证明产品闭环能力"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <label className={labelClass} htmlFor={`citation-quote-${item.key}`}>
                      引用内容
                    </label>
                    <textarea
                      id={`citation-quote-${item.key}`}
                      value={item.quote}
                      onChange={(event) => updateCitation(index, "quote", event.target.value)}
                      rows={3}
                      className={textareaClass}
                      placeholder="摘录可追溯的原文证据"
                    />
                  </div>
                </div>
              ))
            : citations.map((item, i) => (
                <div key={i} className="rounded-panel border border-border-subtle p-3">
                  <div className="flex justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <strong className="text-[13px] leading-5">{item.source}</strong>
                      {item.sourceId ? (
                        <Badge variant="success" size="sm" className="shrink-0">
                          可追溯
                        </Badge>
                      ) : (
                        <Badge variant="warning" size="sm" className="shrink-0">
                          待验证
                        </Badge>
                      )}
                    </span>
                    <span className="text-xs text-ink-muted">{item.reason}</span>
                  </div>
                  <p className="m-0 mt-2 rounded-panel bg-surface-soft p-3 text-[13px] leading-[21px] text-ink-muted">
                    {item.quote}
                  </p>
                </div>
              ))}
        </div>
      </Card>
    </div>
  );
}
