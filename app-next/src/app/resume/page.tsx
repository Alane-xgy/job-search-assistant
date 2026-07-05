import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getResumeData, type ResumeData } from "@/lib/resume-data";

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
  const { resumeVersions, projectExperiences, skillTags } = data;

  return (
    <div className="grid gap-4">
      {error ? (
        <Card className="border border-danger/30 bg-danger-soft p-[18px] text-[13px] font-[650] text-danger">
          {error}
        </Card>
      ) : null}
      {/* Resume versions table */}
      <Card className="p-[18px]">
        <div className="flex items-center justify-between gap-3">
          <h2 className="m-0 text-[18px] font-[650] leading-[26px]">简历版本</h2>
          <Badge variant="ai">Profile</Badge>
        </div>
        <div className="mt-3.5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>版本</TableHead>
                <TableHead>投递方向</TableHead>
                <TableHead>匹配</TableHead>
                <TableHead>更新</TableHead>
                <TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {resumeVersions.map((item) => (
                <TableRow key={item.name}>
                  <TableCell className="font-[650] text-ink">{item.name}</TableCell>
                  <TableCell>{item.target}</TableCell>
                  <TableCell>{item.score}</TableCell>
                  <TableCell>{item.updated}</TableCell>
                  <TableCell>{item.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Project experiences */}
      <Card className="p-[18px]">
        <h2 className="m-0 text-[18px] font-[650] leading-[26px]">项目经历</h2>
        <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {projectExperiences.map((item) => (
            <Card key={item.title} className="min-h-[160px] p-3.5">
              <h3 className="m-0 text-base font-[650] leading-6">{item.title}</h3>
              <p className="m-0 mt-2 text-[13px] leading-[21px] text-ink-muted">{item.detail}</p>
              <div className="mt-3.5 flex flex-wrap gap-2">
                {item.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-chip bg-primary-soft px-[9px] py-[5px] text-xs font-[650] text-primary"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </Card>

      {/* Skill cloud */}
      <Card className="p-[18px]">
        <h2 className="m-0 text-[18px] font-[650] leading-[26px]">技能标签</h2>
        <div className="mt-3.5 flex flex-wrap gap-2">
          {skillTags.map((tag, i) => {
            const tone =
              i % 3 === 0
                ? "bg-ai-soft text-ai"
                : i % 4 === 3
                  ? "bg-success-soft text-success"
                  : "bg-primary-soft text-primary";
            return (
              <span
                key={tag}
                className={`rounded-chip px-[9px] py-[5px] text-xs font-[650] ${tone}`}
              >
                {tag}
              </span>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
