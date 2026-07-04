import { cn } from "@/lib/utils";

interface ScoreRingProps {
  score: number;
  size?: number;
  label?: string;
  className?: string;
}

/** Conic-gradient score ring, ported from the old .score-ring. */
export function ScoreRing({ score, size = 112, label = "匹配度", className }: ScoreRingProps) {
  return (
    <div
      className={cn("relative grid place-items-center rounded-full", className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at center, #fff 0 58%, transparent 59%), conic-gradient(var(--color-primary) ${score}%, var(--color-border-subtle) 0)`,
      }}
    >
      <strong className="col-start-1 row-start-1 -translate-y-2 text-[26px] font-[650] leading-8">
        {score}%
      </strong>
      <span className="col-start-1 row-start-1 translate-y-[18px] text-[11px] font-[650] text-ink-muted">
        {label}
      </span>
    </div>
  );
}
