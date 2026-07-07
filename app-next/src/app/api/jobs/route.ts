import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveUserId } from "@/lib/current-user";
import {
  jobInputToRow,
  rowToJob,
  validateJobInput,
  type JobRow,
} from "@/lib/job-serialize";

// Collection endpoint: list all jobs / create a new job.

export async function GET(request: Request) {
  const userId = resolveUserId(request);
  const rows = await prisma.job.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  const jobs = rows.map((row) => rowToJob(row as unknown as JobRow));
  return NextResponse.json({ jobs });
}

export async function POST(request: Request) {
  const userId = resolveUserId(request);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const result = validateJobInput(body);
  if (!result.ok || !result.data) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  // New jobs sort after everything currently in this user's table.
  const max = await prisma.job.aggregate({
    where: { userId },
    _max: { sortOrder: true },
  });
  const sortOrder = (max._max.sortOrder ?? -1) + 1;

  const row = await prisma.job.create({
    data: { ...jobInputToRow(result.data), userId, sortOrder },
  });

  return NextResponse.json({ job: rowToJob(row as unknown as JobRow) }, { status: 201 });
}
