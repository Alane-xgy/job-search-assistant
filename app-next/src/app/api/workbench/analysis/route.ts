import { NextResponse } from "next/server";
import { saveAnalysisData, validateAnalysisInput } from "@/lib/workbench-data";
import { resolveUserId } from "@/lib/current-user";

// Module-specific write route so saving Analysis never overwrites Interview or
// Review data. Replaces the Analysis tables atomically inside one transaction.
export async function PUT(request: Request) {
  const userId = resolveUserId(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateAnalysisInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveAnalysisData(userId, result.data));
  } catch {
    return NextResponse.json({ error: "AI 分析数据保存失败" }, { status: 500 });
  }
}