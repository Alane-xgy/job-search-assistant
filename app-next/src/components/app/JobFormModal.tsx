"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useAppState, type JobInput } from "@/state/app-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { statusLabels } from "@/lib/status";
import type { JobStatus } from "@/types";
import { cn } from "@/lib/utils";

const STATUS_OPTIONS = Object.entries(statusLabels) as [JobStatus, string][];

// The simple job form covers the plain scalar fields. AI-composed arrays
// (strengths/risks/evidence/prep) are left to the analysis flow and preserved
// untouched on edit — a PATCH that omits them doesn't clear them.
interface FormFields {
  title: string;
  company: string;
  city: string;
  salary: string;
  status: JobStatus;
  matchScore: string;
  jd: string;
}

const EMPTY: FormFields = {
  title: "",
  company: "",
  city: "",
  salary: "",
  status: "NOT_APPLIED",
  matchScore: "0",
  jd: "",
};

const labelClass = "text-xs font-[600] text-ink-muted";
const fieldClass = "mt-1.5 grid gap-1";

export function JobFormModal() {
  const { modalOpen, editing, closeModal, createJob, updateJob } = useAppState();

  const [fields, setFields] = useState<FormFields>(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset the form whenever the modal opens (for create) or the target changes.
  useEffect(() => {
    if (!modalOpen) return;
    setError(null);
    if (editing) {
      setFields({
        title: editing.title,
        company: editing.company,
        city: editing.city,
        salary: editing.salary,
        status: editing.status,
        matchScore: String(editing.matchScore),
        jd: editing.jd,
      });
    } else {
      setFields(EMPTY);
    }
  }, [modalOpen, editing]);

  // Close on Escape while open.
  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, closeModal]);

  if (!modalOpen) return null;

  function set<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setFields((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!fields.title.trim() || !fields.company.trim() || !fields.city.trim()) {
      setError("岗位名称、公司、城市为必填项。");
      return;
    }
    const score = Number(fields.matchScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      setError("匹配度必须是 0-100 的数字。");
      return;
    }

    const payload: JobInput = {
      title: fields.title.trim(),
      company: fields.company.trim(),
      city: fields.city.trim(),
      salary: fields.salary,
      status: fields.status,
      matchScore: Math.round(score),
      jd: fields.jd,
    };

    setSubmitting(true);
    try {
      if (editing) {
        await updateJob(editing.id, payload);
      } else {
        await createJob(payload);
      }
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[540px] overflow-auto rounded-panel bg-white p-6 shadow-[0_24px_60px_rgba(10,20,40,0.22)]">
        <div className="flex items-start justify-between gap-4">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">
            {editing ? "编辑岗位" : "新增岗位"}
          </h2>
          <button
            type="button"
            onClick={closeModal}
            aria-label="关闭"
            className="rounded-control p-1 text-ink-muted transition-colors hover:bg-surface-soft hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form className="mt-4 grid gap-3" onSubmit={handleSubmit}>
          <div className="grid grid-cols-2 gap-3 max-[420px]:grid-cols-1">
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-title">
                岗位名称 *
              </label>
              <Input
                id="job-title"
                value={fields.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="全栈开发实习生"
              />
            </div>
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-company">
                公司 *
              </label>
              <Input
                id="job-company"
                value={fields.company}
                onChange={(e) => set("company", e.target.value)}
                placeholder="星河智能"
              />
            </div>
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-city">
                城市 *
              </label>
              <Input
                id="job-city"
                value={fields.city}
                onChange={(e) => set("city", e.target.value)}
                placeholder="上海"
              />
            </div>
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-salary">
                薪资
              </label>
              <Input
                id="job-salary"
                value={fields.salary}
                onChange={(e) => set("salary", e.target.value)}
                placeholder="200-300/天"
              />
            </div>
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-status">
                状态
              </label>
              <select
                id="job-status"
                value={fields.status}
                onChange={(e) => set("status", e.target.value as JobStatus)}
                className="flex h-9 w-full rounded-control border border-transparent bg-surface-soft px-3 text-sm text-ink outline-none transition-colors focus-visible:border-primary/55 focus-visible:bg-white"
              >
                {STATUS_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className={fieldClass}>
              <label className={labelClass} htmlFor="job-score">
                匹配度（0-100）
              </label>
              <Input
                id="job-score"
                type="number"
                min={0}
                max={100}
                value={fields.matchScore}
                onChange={(e) => set("matchScore", e.target.value)}
              />
            </div>
          </div>

          <div className={fieldClass}>
            <label className={labelClass} htmlFor="job-jd">
              岗位描述
            </label>
            <textarea
              id="job-jd"
              value={fields.jd}
              onChange={(e) => set("jd", e.target.value)}
              rows={4}
              placeholder="粘贴岗位 JD…"
              className="w-full rounded-control border border-transparent bg-surface-soft px-3 py-2 text-sm leading-[21px] text-ink outline-none transition-colors placeholder:text-ink-faint focus-visible:border-primary/55 focus-visible:bg-white"
            />
          </div>

          {error && <p className="m-0 text-[13px] text-danger">{error}</p>}

          <div className="mt-1 flex justify-end gap-2.5">
            <Button type="button" variant="secondary" onClick={closeModal} disabled={submitting}>
              取消
            </Button>
            <Button type="submit" className={cn(submitting && "opacity-70")} disabled={submitting}>
              {submitting ? "保存中…" : editing ? "保存修改" : "创建岗位"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
