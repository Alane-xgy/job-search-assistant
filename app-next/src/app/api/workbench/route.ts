import { NextResponse } from "next/server";
import { getWorkbenchData } from "@/lib/workbench-data";

export async function GET() {
  try {
    return NextResponse.json(await getWorkbenchData());
  } catch {
    return NextResponse.json(
      { error: "Workbench data read failed" },
      { status: 500 },
    );
  }
}
