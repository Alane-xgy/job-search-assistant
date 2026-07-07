import { NextResponse } from "next/server";
import { parseProvider } from "@/lib/parse-data";

// Interview import: pasted text only. Parsing produces a review preview; the
// client appends the confirmed preview through PUT /api/workbench/review.

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { text?: unknown };
  try {
    body = (await request.json()) as { text?: unknown };
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim()) {
    return NextResponse.json({ error: "请粘贴面试记录文本" }, { status: 400 });
  }

  const preview = parseProvider.parseInterview(text);
  return NextResponse.json({ preview });
}
