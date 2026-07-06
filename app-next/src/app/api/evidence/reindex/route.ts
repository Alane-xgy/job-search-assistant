import { NextResponse } from "next/server";
import { rebuildEvidenceIndex } from "@/lib/evidence-index";
import { resolveUserId } from "@/lib/current-user";

// Rebuild the global evidence index from current DB rows. JD fragments stay
// job-scoped and are (re)built lazily during generation, so this route only
// refreshes the resume / skill / review chunks. Scoped to the current user so a
// reindex only rebuilds that user's chunks. Returns the chunk count.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = resolveUserId(request);
  try {
    const count = await rebuildEvidenceIndex(userId);
    return NextResponse.json({ ok: true, count });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "证据索引重建失败" },
      { status: 500 },
    );
  }
}
