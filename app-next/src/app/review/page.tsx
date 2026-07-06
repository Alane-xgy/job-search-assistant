import type { ReviewData } from "@/lib/workbench-data";
import { getReviewData } from "@/lib/workbench-data";
import { ReviewEditor } from "./ReviewEditor";

export const dynamic = "force-dynamic";

const emptyReview: ReviewData = {
  records: [],
  questions: [],
  improvementPlan: [],
};

export default async function ReviewPage() {
  let initialData = emptyReview;
  let loadError: string | null = null;

  try {
    initialData = await getReviewData();
  } catch {
    loadError = "复盘数据读取失败";
  }

  return <ReviewEditor initialData={initialData} loadError={loadError} />;
}
