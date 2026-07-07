import { NextResponse } from "next/server";
import { parseProvider } from "@/lib/parse-data";

// JD import: pasted text only. Parsing produces a job preview; the client
// appends the confirmed preview through POST /api/jobs.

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
    return NextResponse.json({ error: "请粘贴职位描述文本" }, { status: 400 });
  }

  const preview = parseProvider.parseJd(text);
  return NextResponse.json({ preview });
}
