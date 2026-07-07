import type { AnalysisData } from "@/lib/workbench-data";
import { getAnalysisData } from "@/lib/workbench-data";
import { DEFAULT_USER_ID } from "@/lib/current-user";
import { AnalysisEditor } from "./AnalysisEditor";

export const dynamic = "force-dynamic";

const emptyAnalysis: AnalysisData = {
  keywords: [],
  recommendations: [],
  citations: [],
};

export default async function AnalysisPage() {
  let initialData = emptyAnalysis;
  let loadError: string | null = null;

  try {
    initialData = await getAnalysisData(DEFAULT_USER_ID);
  } catch {
    loadError = "AI 分析数据读取失败";
  }

  return <AnalysisEditor initialData={initialData} loadError={loadError} />;
}
