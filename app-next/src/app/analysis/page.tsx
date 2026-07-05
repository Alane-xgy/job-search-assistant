import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScoreRing } from "@/components/app/ScoreRing";
import { EvidenceMap } from "@/components/app/EvidenceMap";
import { getAnalysisData } from "@/lib/workbench-data";

export const dynamic = "force-dynamic";

export default async function AnalysisPage() {
  let data;
  try {
    data = await getAnalysisData();
  } catch {
    return <Card className="p-[18px]">AI analysis data failed to load.</Card>;
  }

  const { keywords, recommendations, citations } = data;
  return (
    <div className="grid gap-4">
      {/* Report header */}
      <Card className="p-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[18px] font-[650] leading-[26px]">岗位匹配报告</h2>
              <Badge variant="ai">RAG</Badge>
            </div>
            <p className="m-0 mt-2 max-w-[520px] text-[13px] leading-[21px] text-ink-muted">
              AI 应用方向的匹配度最高，核心证据集中在 RAG、可信输出和项目闭环。
            </p>
            <EvidenceMap />
          </div>
          <div className="flex items-center gap-4">
            <ScoreRing score={88} />
            <Button variant="secondary">生成最新报告</Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Keywords */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">岗位关键词覆盖</h3>
          <div className="mt-3.5 grid gap-2.5">
            {keywords.map((item) => (
              <div key={item.label} className="grid gap-2.5 rounded-panel border border-border-subtle p-3">
                <div className="flex justify-between gap-3">
                  <strong className="text-[13px] leading-5">{item.label}</strong>
                  <span className="text-xs text-ink-muted">{item.weight}</span>
                </div>
                <Progress value={item.score} />
              </div>
            ))}
          </div>
        </Card>

        {/* Recommendations */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">简历优化建议</h3>
          <div className="mt-3.5 grid gap-2.5">
            {recommendations.map((item, i) => (
              <div
                key={i}
                className="rounded-panel border border-border-subtle p-3 text-[13px] leading-[21px] text-ink-muted"
              >
                {item}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Citations */}
      <Card className="p-[18px]">
        <h3 className="m-0 text-base font-[650] leading-6">引用来源</h3>
        <div className="mt-3.5 grid gap-2.5">
          {citations.map((item, i) => (
            <div key={i} className="rounded-panel border border-border-subtle p-3">
              <div className="flex justify-between gap-3">
                <strong className="text-[13px] leading-5">{item.source}</strong>
                <span className="text-xs text-ink-muted">{item.reason}</span>
              </div>
              <p className="m-0 mt-2 rounded-panel bg-surface-soft p-3 text-[13px] leading-[21px] text-ink-muted">
                {item.quote}
              </p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
