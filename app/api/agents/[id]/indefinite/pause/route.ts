import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Pause indefinite run. Idempotent. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  const session = await prisma.indefiniteSession.findFirst({
    where: {
      agentId,
      status: "running",
    },
    orderBy: { startedAt: "desc" },
  });
  if (!session) {
    return NextResponse.json(
      { error: "No running session for this agent" },
      { status: 404 }
    );
  }
  await prisma.indefiniteSession.update({
    where: { id: session.id },
    data: { status: "paused", lastHeartbeatAt: new Date() },
  });
  return NextResponse.json({ sessionId: session.id, status: "paused" });
}
