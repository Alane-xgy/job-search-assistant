import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  partialInputToRow,
  rowToJob,
  validateJobInput,
  type JobRow,
} from "@/lib/job-serialize";

// Single-record endpoint: read / update / delete one job.
// In Next.js 15 the dynamic `params` is a Promise and must be awaited.

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  const row = await prisma.job.findUnique({ where: { id } });
  if (!row) {
    return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
  }
  return NextResponse.json({ job: rowToJob(row as unknown as JobRow) });
}

export async function PATCH(request: Request, { params }: Context) {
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

  try {
    const row = await prisma.job.update({ where: { id }, data });
    return NextResponse.json({ job: rowToJob(row as unknown as JobRow) });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
    }
    throw error;
  }
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  try {
    await prisma.job.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json({ error: "岗位不存在" }, { status: 404 });
    }
    throw error;
  }
}
