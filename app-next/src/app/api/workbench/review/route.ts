import { NextResponse } from "next/server";
import { saveReviewData, validateReviewInput } from "@/lib/workbench-data";

// Module-specific write route so saving Review never overwrites Analysis or
// Interview data. Replaces the Review tables atomically inside one transaction.
export async function PUT(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateReviewInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveReviewData(result.data));
  } catch {
    return NextResponse.json({ error: "复盘数据保存失败" }, { status: 500 });
  }
}
