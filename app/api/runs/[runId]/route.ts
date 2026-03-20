import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ runId: string }> }
) {
  const auth = await getPrismaUserFromSession();
  if (!auth.ok) return auth.response;

  const { runId } = await params;
  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    include: { agent: { select: { id: true, name: true, ownerId: true } } },
  });
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });
  if (run.agent.ownerId !== auth.prismaUser.id) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  let logs: { at: string; message: string; cost?: number }[] = [];
  try {
    logs = run.logs ? (JSON.parse(run.logs) as { at: string; message: string; cost?: number }[]) : [];
  } catch (_) {}

  return NextResponse.json({
    id: run.id,
    agentId: run.agentId,
    agentName: run.agent.name,
    status: run.status,
    triggerMessage: run.triggerMessage,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    totalCost: run.totalCost,
    currentStep: run.currentStep,
    error: run.error,
    logs,
  });
}
