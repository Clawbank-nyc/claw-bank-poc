import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runIndefiniteWorkerTick } from "@/lib/indefinite-run-worker";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Resume a paused indefinite run. Idempotent. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  const session = await prisma.indefiniteSession.findFirst({
    where: { agentId, status: "paused" },
    orderBy: { startedAt: "desc" },
  });
  if (!session) {
    return NextResponse.json(
      { error: "No paused session for this agent" },
      { status: 404 }
    );
  }
  await prisma.indefiniteSession.update({
    where: { id: session.id },
    data: { status: "running", lastHeartbeatAt: new Date() },
  });
  void runIndefiniteWorkerTick();
  return NextResponse.json({ sessionId: session.id, status: "running" });
}
