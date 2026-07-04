import { Badge } from "@/components/ui/badge";
import { statusLabels } from "@/lib/status";
import type { JobStatus } from "@/types";
import { cn } from "@/lib/utils";

const statusStyles: Record<JobStatus, string> = {
  INTERVIEW: "bg-ai-soft text-ai",
  APPLIED: "bg-primary-soft text-primary",
  OFFER: "bg-success-soft text-success",
  WRITTEN_TEST: "bg-warning-soft text-[#9a5b00]",
  NOT_APPLIED: "bg-surface-soft text-ink-muted",
  REJECTED: "bg-danger-soft text-danger",
};

export function StatusBadge({
  status,
  className,
}: {
  status: JobStatus;
  className?: string;
}) {
  return (
    <Badge className={cn("border-0 font-semibold", statusStyles[status], className)}>
      {statusLabels[status]}
    </Badge>
  );
}
