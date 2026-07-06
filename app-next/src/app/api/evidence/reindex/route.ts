import { NextResponse } from "next/server";
import { rebuildEvidenceIndex } from "@/lib/evidence-index";

// Rebuild the global evidence index from current DB rows. JD fragments stay
// job-scoped and are (re)built lazily during generation, so this route only
// refreshes the resume / skill / review chunks. Returns the chunk count.
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const count = await rebuildEvidenceIndex();
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "证据索引重建失败" },
      { status: 500 },
    );
  }
}
