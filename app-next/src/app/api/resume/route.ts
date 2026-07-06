import { NextResponse } from "next/server";
import { getResumeData, saveResumeData, validateResumeInput } from "@/lib/resume-data";
import { resolveUserId } from "@/lib/current-user";

// Resume data endpoint. PUT replaces all three resume tables atomically so
// their user-controlled display order stays aligned with the submitted arrays.
export async function GET(request: Request) {
  const userId = resolveUserId(request);
  try {
    return NextResponse.json(await getResumeData(userId));
  } catch {
    return NextResponse.json(
      { error: "简历数据读取失败" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const userId = resolveUserId(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateResumeInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  try {
    return NextResponse.json(await saveResumeData(userId, result.data));
  } catch {
    return NextResponse.json(
      { error: "简历数据保存失败" },
      { status: 500 },
    );
  }
}
