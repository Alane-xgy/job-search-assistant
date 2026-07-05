import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { getReviewData } from "@/lib/workbench-data";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  let data;
  try {
    data = await getReviewData();
  } catch {
    return <Card className="p-[18px]">Review data failed to load.</Card>;
  }

  const { records, questions, improvementPlan } = data;
  return (
    <div className="grid gap-4">
      {/* Records table */}
      <Card className="p-[18px]">
        <h2 className="m-0 text-[18px] font-[650] leading-[26px]">面试记录</h2>
        <Table className="mt-3.5">
          <TableHeader>
            <TableRow>
              <TableHead>公司</TableHead>
              <TableHead>岗位</TableHead>
              <TableHead>轮次</TableHead>
              <TableHead>结果</TableHead>
              <TableHead>主要缺口</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {records.map((item, i) => (
              <TableRow key={i}>
                <TableCell className="font-[650] text-ink">{item.company}</TableCell>
                <TableCell>{item.role}</TableCell>
                <TableCell>{item.round}</TableCell>
                <TableCell>
                  {item.result} · {item.score}
                </TableCell>
                <TableCell>{item.issue}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="grid grid-cols-[minmax(300px,0.95fr)_minmax(360px,1.05fr)] gap-4 max-[900px]:grid-cols-1">
        {/* Question review */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">问题回顾</h3>
          <div className="mt-3.5 grid gap-2.5">
            {questions.map((item, i) => (
              <div
                key={i}
                className="grid gap-1.5 rounded-panel bg-surface-soft p-3"
              >
                <span className="text-xs text-ink-muted">{item.topic}</span>
                <strong className="text-sm leading-[22px]">{item.question}</strong>
              </div>
            ))}
          </div>
        </Card>

        {/* Improvement plan */}
        <Card className="p-[18px]">
          <h3 className="m-0 text-base font-[650] leading-6">改进计划</h3>
          <div className="mt-3.5 grid gap-2.5">
            {improvementPlan.map((item, i) => (
              <div
                key={i}
                className="grid gap-1.5 rounded-panel border border-border-subtle p-3"
              >
                <span className="justify-self-start rounded-chip bg-warning-soft px-2 py-1 text-[11px] font-bold text-[#9a5b00]">
                  {item.status}
                </span>
                <strong className="text-sm leading-[22px]">{item.title}</strong>
                <p className="m-0 text-[13px] leading-[21px] text-ink-muted">{item.detail}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
