import { NextResponse } from "next/server";
import { getWorkbenchData } from "@/lib/workbench-data";
import { resolveUserId } from "@/lib/current-user";

export async function GET(request: Request) {
  const userId = resolveUserId(request);
  try {
    return NextResponse.json(await getWorkbenchData(userId));
  } catch {
    return NextResponse.json(
      { error: "Workbench data read failed" },
      { status: 500 },
    );
  }
}
