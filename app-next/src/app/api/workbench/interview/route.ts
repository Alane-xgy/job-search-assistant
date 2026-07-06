import { NextResponse } from "next/server";
import { saveInterviewData, validateInterviewInput } from "@/lib/workbench-data";
import { resolveUserId } from "@/lib/current-user";

// Module-specific write route so saving Interview never overwrites Analysis or
// Review data. Replaces the Interview tables atomically inside one transaction.
export async function PUT(request: Request) {
  const userId = resolveUserId(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateInterviewInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveInterviewData(userId, result.data));
  } catch {
    return NextResponse.json({ error: "面试准备数据保存失败" }, { status: 500 });
  }
}
