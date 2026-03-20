import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runIndefiniteWorkerTick } from "@/lib/indefinite-run-worker";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Start indefinite run. Idempotent: if agent already has active session, return it. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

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
