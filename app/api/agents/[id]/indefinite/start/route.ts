import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runIndefiniteWorkerTick } from "@/lib/indefinite-run-worker";

/** Start indefinite run. Idempotent: if agent already has active session, return it. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });

  const active = await prisma.indefiniteSession.findFirst({
    where: {
      agentId,
      status: { in: ["running", "paused", "starting"] },
    },
    orderBy: { startedAt: "desc" },
  });

  if (active) {
    return NextResponse.json({
      sessionId: active.id,
      status: active.status,
      message: "Session already active",
    });
  }

  const session = await prisma.indefiniteSession.create({
    data: {
      agentId,
      status: "starting",
    },
  });

  void runIndefiniteWorkerTick();

  return NextResponse.json({
    sessionId: session.id,
    status: session.status,
  });
}
