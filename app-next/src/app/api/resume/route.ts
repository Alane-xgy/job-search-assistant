import { NextResponse } from "next/server";
import { getResumeData } from "@/lib/resume-data";

// Read-only Resume data endpoint. Write flows belong in a later slice.
export async function GET() {
  try {
    return NextResponse.json(await getResumeData());
  } catch {
    return NextResponse.json(
      { error: "简历数据读取失败" },
      { status: 500 },
    );
  }
}
