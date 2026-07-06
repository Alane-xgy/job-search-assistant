import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveUserId } from "@/lib/current-user";
import {
  partialInputToRow,
  rowToJob,
  validateJobInput,
  type JobRow,
} from "@/lib/job-serialize";

// Single-record endpoint: read / update / delete one job.
// In Next.js 15 the dynamic `params` is a Promise and must be awaited.
//
// Every single-record op is scoped by both id AND userId so a user can never
// read or mutate another user's job — a cross-user id simply resolves to 404.

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const userId = resolveUserId(request);
  const { id } = await params;
  const row = await prisma.job.findFirst({ where: { id, userId } });
  if (!row) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
  }
  return NextResponse.json({ job: rowToJob(row as unknown as JobRow) });
}

export async function PATCH(request: Request, { params }: Context) {
  const userId = resolveUserId(request);
  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  // Validate only the fields present in the PATCH body.
  const result = validateJobInput(body, { partial: true });
  if (!result.ok) {
    return NextResponse.json({ error: result.errors.join("；") }, { status: 400 });
  }

  const data = partialInputToRow(body);
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "没有可更新的字段" }, { status: 400 });
  }

  // Scope the update by userId as well: updateMany reports how many rows
  // matched, so a cross-user (or missing) id updates nothing and returns 404
  // without leaking the row's existence.
  const updated = await prisma.job.updateMany({ where: { id, userId }, data });
  if (updated.count === 0) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
  }

  const row = await prisma.job.findFirst({ where: { id, userId } });
  return NextResponse.json({ job: rowToJob(row as unknown as JobRow) });
}

export async function DELETE(request: Request, { params }: Context) {
  const userId = resolveUserId(request);
  const { id } = await params;
  const existing = await prisma.job.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
  }

  await prisma.job.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

