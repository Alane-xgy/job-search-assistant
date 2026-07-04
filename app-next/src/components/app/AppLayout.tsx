"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { InsightPanel } from "./InsightPanel";
import { JobFormModal } from "./JobFormModal";
import { pageContent } from "@/data/mock";
import type { PageId } from "@/types";

const ROUTE_TO_PAGE: Record<string, PageId> = {
  "/": "dashboard",
  "/resume": "resume",
  "/analysis": "analysis",
  "/interview": "interview",
  "/review": "review",
};

/**
 * Three-column workbench shell: sidebar | (topbar + main) | insight panel.
 * Ported from the Vite AppLayout. In the App Router the routed page arrives as
 * `children` instead of react-router's <Outlet />, and the active page is
 * derived from usePathname() instead of useLocation().
 */
export function AppLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const mainRef = useRef<HTMLDivElement>(null);
  const pageId = ROUTE_TO_PAGE[pathname] ?? "dashboard";
  const content = pageContent[pageId];

  // Reset scroll on route change, matching the old resetPageScroll behavior.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [pathname]);

  return (
    <div className="grid min-h-screen grid-cols-[240px_minmax(0,1fr)_360px] grid-rows-[72px_minmax(0,1fr)] max-[1180px]:grid-cols-[220px_minmax(0,1fr)] max-[900px]:block">
      <div className="col-start-1 row-span-2 row-start-1">
        <Sidebar />
      </div>
      <div className="col-start-2 row-start-1">
        <Topbar content={content} />
      </div>
      <main
        ref={mainRef}
        className="col-start-2 row-start-2 overflow-auto p-6 max-[900px]:p-4"
      >
        {children}
      </main>
      <div className="col-start-3 row-span-2 row-start-1 overflow-auto max-[1180px]:col-start-2 max-[1180px]:row-span-1 max-[1180px]:row-start-3">
        <InsightPanel />
      </div>
    </div>
  );
}
