"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FileText,
  Sparkles,
  MessageSquare,
  RotateCcw,
  Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", label: "岗位追踪", icon: LayoutDashboard, end: true },
  { to: "/resume", label: "简历库", icon: FileText, end: false },
  { to: "/analysis", label: "AI 分析", icon: Sparkles, end: false },
  { to: "/interview", label: "面试准备", icon: MessageSquare, end: false },
  { to: "/review", label: "复盘", icon: RotateCcw, end: false },
  { to: "/import", label: "导入解析", icon: Upload, end: false },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="h-full border-r border-border-subtle bg-white/60 px-4 py-5 backdrop-blur-xl">
      <div className="flex min-h-12 items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-[10px] bg-ink text-xs font-bold text-white">
          AI
        </div>
        <div>
          <strong className="block text-sm font-semibold">求职助手</strong>
          <span className="mt-0.5 block text-[11px] text-ink-muted">
            实习求职工作台
          </span>
        </div>
      </div>

      <nav className="mt-7 grid gap-1.5">
        {navItems.map((item) => {
          const isActive = item.end
            ? pathname === item.to
            : pathname === item.to || pathname.startsWith(`${item.to}/`);
          return (
            <Link
              key={item.to}
              href={item.to}
              className={cn(
                "flex min-h-10 items-center gap-2.5 rounded-control px-3 text-sm font-medium no-underline transition-colors",
                isActive
                  ? "bg-primary-soft text-primary"
                  : "text-ink-muted hover:bg-primary-soft hover:text-primary",
              )}
            >
              <item.icon className="h-[18px] w-[18px]" strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-7 rounded-panel border border-border-subtle bg-white/75 p-3.5 shadow-soft">
        <div className="flex justify-between text-xs text-ink-muted">
          <span>资料完整度</span>
          <strong className="text-ink">86%</strong>
        </div>
        <div className="my-3 h-1.5 overflow-hidden rounded-chip bg-surface-soft">
          <span className="block h-full rounded-[inherit] bg-primary" style={{ width: "86%" }} />
        </div>
        <p className="m-0 text-xs leading-[18px] text-ink-muted">
          补充一条后端稳定性经历，可把全栈岗位匹配度再拉高一档。
        </p>
      </div>
    </aside>
  );
}
