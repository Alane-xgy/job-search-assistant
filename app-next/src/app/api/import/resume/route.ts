import { NextResponse } from "next/server";
import { parseProvider } from "@/lib/parse-data";
import { extractPdfText, PdfUnavailableError } from "@/lib/pdf-extract";

// Resume import: accept either a PDF upload (multipart/form-data with a `file`
// field) or pasted text (JSON `{ text }`). Parsing only produces a preview;
// the client appends the confirmed preview through PUT /api/resume.

export const dynamic = "force-dynamic";

async function readResumeText(request: Request): Promise<string> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData();
    const file = form.get("file");
    if (file instanceof File) {
      const buffer = Buffer.from(await file.arrayBuffer());
      return extractPdfText(buffer);
    }
    const text = form.get("text");
    return typeof text === "string" ? text : "";
  }

  const body = (await request.json()) as { text?: unknown };
  return typeof body.text === "string" ? body.text : "";
}

export async function POST(request: Request) {
  let text: string;
  try {
    text = await readResumeText(request);
  } catch (error) {
    if (error instanceof PdfUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    return NextResponse.json({ error: "无法读取上传内容，请改为粘贴文本" }, { status: 400 });
  }

  if (!text.trim()) {
    return NextResponse.json({ error: "请提供简历文本或可解析的 PDF" }, { status: 400 });
  }

  const preview = parseProvider.parseResume(text);
  return NextResponse.json({ preview });
}
