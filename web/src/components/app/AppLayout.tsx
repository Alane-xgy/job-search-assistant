import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { InsightPanel } from "./InsightPanel";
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
 * Ported from the old .app-shell grid. Uses explicit grid placement so the
 * row-spanning sidebar and insight panel land in the right columns.
 */
export function AppLayout() {
  const location = useLocation();
  const mainRef = useRef<HTMLDivElement>(null);
  const pageId = ROUTE_TO_PAGE[location.pathname] ?? "dashboard";
  const content = pageContent[pageId];

  // Reset scroll on route change, matching the old resetPageScroll behavior.
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0, behavior: "auto" });
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname]);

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
        <Outlet />
      </main>
      <div className="col-start-3 row-span-2 row-start-1 overflow-auto max-[1180px]:col-start-2 max-[1180px]:row-span-1 max-[1180px]:row-start-3">
        <InsightPanel />
      </div>
    </div>
  );
}
