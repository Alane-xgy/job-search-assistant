import type { Metadata } from "next";
import "./globals.css";
import { AppStateProvider } from "@/state/app-state";
import { AppLayout } from "@/components/app/AppLayout";

export const metadata: Metadata = {
  title: "AI 实习求职助手",
  description:
    "把投递管理、简历/JD 分析、面试准备与复盘整合到一个界面的 AI 求职工作台。",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>
        <AppStateProvider>
          <AppLayout>{children}</AppLayout>
        </AppStateProvider>
      </body>
    </html>
  );
}
