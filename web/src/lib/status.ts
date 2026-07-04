import type { JobStatus } from "@/types";

export const statusLabels: Record<JobStatus, string> = {
  NOT_APPLIED: "未投递",
  APPLIED: "已投递",
  WRITTEN_TEST: "笔试",
  INTERVIEW: "面试",
  OFFER: "Offer",
  REJECTED: "拒绝",
};

// Tailwind classes per status, mirroring the old status-chip[data-status] rules.
export const statusChipClass: Record<JobStatus, string> = {
  NOT_APPLIED: "bg-surface-soft text-ink-muted",
  APPLIED: "bg-primary-soft text-primary",
  WRITTEN_TEST: "bg-warning-soft text-[#9a5b00]",
  INTERVIEW: "bg-ai-soft text-ai",
  OFFER: "bg-success-soft text-success",
  REJECTED: "bg-danger-soft text-danger",
};
