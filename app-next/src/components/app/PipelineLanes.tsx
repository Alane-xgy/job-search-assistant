"use client";

import { useAppState } from "@/state/app-state";
import type { JobStatus } from "@/types";
import { cn } from "@/lib/utils";

interface Lane {
  label: string;
  statuses: JobStatus[];
  tone: "blue" | "amber" | "purple" | "green" | "plain";
}

const lanes: Lane[] = [
  { label: "未投递", statuses: ["NOT_APPLIED"], tone: "plain" },
  { label: "已投递", statuses: ["APPLIED"], tone: "blue" },
  { label: "笔试", statuses: ["WRITTEN_TEST"], tone: "amber" },
  { label: "面试", statuses: ["INTERVIEW"], tone: "purple" },
  { label: "Offer", statuses: ["OFFER"], tone: "green" },
];

const toneClass: Record<Lane["tone"], string> = {
  blue: "bg-primary-soft",
  amber: "bg-warning-soft",
  purple: "bg-ai-soft",
  green: "bg-success-soft",
  plain: "bg-surface-soft",
};

/** 5-segment status pipeline, ported from .pipeline-lanes. */
export function PipelineLanes() {
  const { jobs } = useAppState();
  return (
    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {lanes.map((lane) => {
        const count = jobs.filter((job) => lane.statuses.includes(job.status)).length;
        return (
          <div
            key={lane.label}
            className={cn(
              "relative min-h-[72px] overflow-hidden rounded-panel p-3",
              toneClass[lane.tone],
            )}
          >
            <span className="relative z-10 block text-xs font-semibold text-ink-muted">
              {lane.label}
            </span>
            <strong className="relative z-10 mt-1.5 block text-[26px] leading-8">{count}</strong>
            <span
              className="absolute -bottom-7 -right-4 h-[76px] w-[76px] rounded-full border-[12px] border-ink/[0.05]"
              aria-hidden
            />
          </div>
        );
      })}
    </div>
  );
}
