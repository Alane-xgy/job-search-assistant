import { cn } from "@/lib/utils";

const nodes = [
  { label: "简历", tone: "bg-primary-soft text-primary" },
  { label: "项目", tone: "bg-ai-soft text-ai" },
  { label: "JD", tone: "bg-success-soft text-success" },
] as const;

/** 简历 → 项目 → JD 连线图, ported from .evidence-map. */
export function EvidenceMap() {
  return (
    <div className="mt-3.5 flex items-center gap-2">
      {nodes.map((node, index) => (
        <div key={node.label} className="flex flex-1 items-center gap-2 last:flex-none">
          <span
            className={cn(
              "grid h-7 min-w-[44px] place-items-center rounded-chip text-xs font-semibold",
              node.tone,
            )}
          >
            {node.label}
          </span>
          {index < nodes.length - 1 && (
            <span
              className="h-px flex-1 bg-gradient-to-r from-border to-primary/40"
              aria-hidden
            />
          )}
        </div>
      ))}
    </div>
  );
}
