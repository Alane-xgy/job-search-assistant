"use client";

import { usePathname } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScoreRing } from "./ScoreRing";
import { useAppState } from "@/state/app-state";
import { pageContent } from "@/data/mock";
import type { EvidenceItem, PageId, PrepItem } from "@/types";
import { cn } from "@/lib/utils";

const ROUTE_TO_PAGE: Record<string, PageId> = {
  "/": "dashboard",
  "/resume": "resume",
  "/analysis": "analysis",
  "/interview": "interview",
  "/review": "review",
};

function EvidenceCard({ item }: { item: EvidenceItem }) {
  return (
    <Card className="p-3">
      <header className="mb-2 flex items-center justify-between gap-2">
        <strong className="text-[13px] leading-5">{item.title}</strong>
        <span className="whitespace-nowrap rounded-chip bg-surface-soft px-2 py-1 text-[11px] font-[650] text-ink-muted">
          {item.type} · {item.relevance}
        </span>
      </header>
      <p className="m-0 text-[12px] leading-[19px] text-ink-muted">{item.quote}</p>
    </Card>
  );
}

function PrepCard({ item }: { item: PrepItem }) {
  const high = item.priority === "high";
  return (
    <Card className="p-3">
      <header className="mb-2 flex items-center justify-between gap-2">
        <strong className="text-[13px] leading-5">{item.title}</strong>
        <span
          className={cn(
            "whitespace-nowrap rounded-chip px-2 py-1 text-[11px] font-[650]",
            high ? "bg-warning-soft text-[#9a5b00]" : "bg-surface-soft text-ink-muted",
          )}
        >
          {high ? "优先" : "常规"}
        </span>
      </header>
      <p className="m-0 text-[12px] leading-[19px] text-ink-muted">{item.detail}</p>
    </Card>
  );
}

export function InsightPanel() {
  const pathname = usePathname();
  const { selectedJob } = useAppState();
  const pageId = ROUTE_TO_PAGE[pathname] ?? "dashboard";
  const content = pageContent[pageId];

  // On dashboard the panel follows the selected job; elsewhere it uses page content.
  // selectedJob can be null before jobs load or when the table is empty.
  const isDashboard = pageId === "dashboard";
  const score = isDashboard ? selectedJob?.matchScore ?? content.score : content.score;
  const summary = isDashboard ? selectedJob?.summary ?? content.summary : content.summary;
  const evidence = isDashboard
    ? selectedJob?.evidence ?? []
    : content.evidence ?? selectedJob?.evidence ?? [];
  const prep = isDashboard
    ? selectedJob?.prep ?? []
    : content.prep ?? selectedJob?.prep ?? [];

  return (
    <aside className="flex flex-col gap-4 overflow-auto border-l border-border-subtle bg-white/70 p-5 backdrop-blur-lg">
      <div>
        <p className="m-0 mb-[3px] text-[11px] font-[650] uppercase leading-4 text-ink-faint">
          {content.kicker}
        </p>
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">{content.insightTitle}</h2>
          <Badge variant="ai">{content.insightBadge}</Badge>
        </div>
      </div>

      <div className="grid grid-cols-[116px_minmax(0,1fr)] items-center gap-4">
        <ScoreRing score={score} />
        <p className="m-0 text-[13px] leading-[22px] text-ink-muted">{summary}</p>
      </div>

      <div className="grid grid-cols-2 gap-[10px]">
        <Button variant="primary">生成分析</Button>
        <Button variant="secondary">导出证据</Button>
      </div>

      <div>
        <p className="m-0 mb-[6px] text-[12px] font-[600] leading-[18px] text-ink-muted">证据卡片</p>
        <div className="grid gap-[10px]">
          {evidence.map((item, i) => (
            <EvidenceCard key={i} item={item} />
          ))}
        </div>
      </div>

      <div>
        <p className="m-0 mb-[6px] text-[12px] font-[600] leading-[18px] text-ink-muted">准备清单</p>
        <div className="grid gap-[10px]">
          {prep.map((item, i) => (
            <PrepCard key={i} item={item} />
          ))}
        </div>
      </div>
    </aside>
  );
}
