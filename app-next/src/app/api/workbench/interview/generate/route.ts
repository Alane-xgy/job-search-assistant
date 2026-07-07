import { NextResponse } from "next/server";
import { generateInterview } from "@/lib/interview-generate";
import { resolveUserId } from "@/lib/current-user";

// AI interview-prep generation route. Produces a preview only — it never writes
// to the database. The client loads the preview into the InterviewEditor draft
// and persists through the existing PUT /api/workbench/interview path.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = resolveUserId(request);

  let body: { jobId?: unknown };
  try {
    body = (await request.json()) as { jobId?: unknown };
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
  if (!jobId) {
    return NextResponse.json({ error: "请先选择一个岗位" }, { status: 400 });
  }

  let result;
  try {
    result = await generateInterview(userId, jobId);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 生成失败" },
      { status: 502 },
    );
  }

  if (!result) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 400 });
  }

  return NextResponse.json({ preview: result.data, source: result.source });
}
