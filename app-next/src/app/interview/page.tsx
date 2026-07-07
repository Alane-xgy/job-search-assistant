import type { InterviewData } from "@/lib/workbench-data";
import { getInterviewData } from "@/lib/workbench-data";
import { DEFAULT_USER_ID } from "@/lib/current-user";
import { InterviewEditor } from "./InterviewEditor";

export const dynamic = "force-dynamic";

const emptyInterview: InterviewData = {
  upcomingInterviews: [],
  questions: [],
  focusItems: [],
};

export default async function InterviewPage() {
  let initialData = emptyInterview;
  let loadError: string | null = null;

  try {
    initialData = await getInterviewData(DEFAULT_USER_ID);
  } catch {
    loadError = "面试准备数据读取失败";
  }

  return <InterviewEditor initialData={initialData} loadError={loadError} />;
}
