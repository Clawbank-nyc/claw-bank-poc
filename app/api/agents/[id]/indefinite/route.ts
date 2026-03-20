import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Get current indefinite session for agent (running/paused/starting). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  const session = await prisma.indefiniteSession.findFirst({
    where: {
      agentId,
      status: { in: ["running", "paused", "starting", "stopping"] },
    },
    orderBy: { startedAt: "desc" },
  });
  if (!session) return NextResponse.json({ session: null });
  return NextResponse.json({
    session: {
      id: session.id,
      status: session.status,
      startedAt: session.startedAt,
      lastHeartbeatAt: session.lastHeartbeatAt,
      iterationCount: session.iterationCount,
      sessionSpend: session.sessionSpend,
      failureReason: session.failureReason,
    },
  });
}
