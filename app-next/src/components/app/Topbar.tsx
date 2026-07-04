"use client";

import { Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppState } from "@/state/app-state";
import type { PageContent } from "@/types";

interface TopbarProps {
  content: PageContent;
}

export function Topbar({ content }: TopbarProps) {
  const { query, setQuery, openCreate } = useAppState();

  return (
    <header className="grid grid-cols-1 items-center gap-4 border-b border-border-subtle bg-white/80 px-6 py-3.5 backdrop-blur-lg md:grid-cols-[minmax(220px,1fr)_minmax(260px,420px)_auto]">
      <div>
        <p className="mb-0.5 text-[11px] font-semibold uppercase leading-4 text-ink-faint">
          {content.kicker}
        </p>
        <h1 className="text-[22px] font-[650] leading-7 text-ink">{content.title}</h1>
      </div>

      <div className="relative flex items-center">
        <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-faint" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索岗位、公司或城市"
          className="pl-9"
          aria-label="搜索岗位"
        />
      </div>

      <Button className="justify-self-end" onClick={openCreate}>
        <Plus className="h-4 w-4" />
        {content.action}
      </Button>
    </header>
  );
}
