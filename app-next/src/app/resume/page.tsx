import { getResumeData, type ResumeData } from "@/lib/resume-data";
import { ResumeEditor } from "./ResumeEditor";

// Read persisted resume data on every request instead of freezing it at build
// time — otherwise an empty build-time DB would be baked into a static page.
export const dynamic = "force-dynamic";

async function loadResumePageData(): Promise<{
  data: ResumeData;
  error: string | null;
}> {
  try {
    return { data: await getResumeData(), error: null };
  } catch {
    return {
      data: {
        resumeVersions: [],
        projectExperiences: [],
        skillTags: [],
      },
      error: "简历数据暂时无法读取",
    };
  }
}

export default async function ResumePage() {
  const { data, error } = await loadResumePageData();
  return <ResumeEditor initialData={data} loadError={error} />;
}
