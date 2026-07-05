import { Card } from "@/components/ui/card";
import { getInterviewData } from "@/lib/workbench-data";

export const dynamic = "force-dynamic";

export default async function InterviewPage() {
  let data;
  try {
    data = await getInterviewData();
  } catch {
    return <Card className="p-[18px]">Interview data failed to load.</Card>;
  }

  const { upcomingInterviews, questions, focusItems } = data;
  return (
    <div className="grid gap-4">
      {/* Upcoming */}
      <Card className="p-[18px]">
        <h2 className="m-0 text-[18px] font-[650] leading-[26px]">即将面试</h2>
        <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
          {upcomingInterviews.map((item, i) => (
            <div key={i} className="grid gap-2 rounded-panel border border-border-subtle p-3">
              <div className="flex justify-between gap-3">
                <strong className="text-[13px] leading-5">{item.company}</strong>
                <span className="text-xs text-ink-muted">
                  {item.role} · {item.round}
                </span>
              </div>
              <b className="text-lg leading-6 text-primary">{item.time}</b>
              <p className="m-0 text-[13px] leading-[21px] text-ink-muted">{item.focus}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Question bank */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">AI 面试题</h3>
          <div className="mt-3.5 grid gap-2.5">
            {questions.map((item, i) => (
              <div key={i} className="grid gap-1.5 rounded-panel border border-border-subtle p-3">
                <span className="text-xs text-ink-muted">
                  {item.topic} · {item.level}
                </span>
                <strong className="text-sm leading-[22px]">{item.question}</strong>
              </div>
            ))}
          </div>
        </Card>

        {/* Focus points */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">复习重点</h3>
          <div className="mt-3.5 grid gap-2.5">
            {focusItems.map((item, i) => (
              <div
                key={i}
                className="rounded-panel border border-border-subtle bg-gradient-to-r from-ai-soft to-white p-3 text-[13px] font-[650] leading-[21px] text-ai"
              >
                {item}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
