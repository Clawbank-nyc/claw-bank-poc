import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";

/** Get session details by id. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  const auth = await getPrismaUserFromSession();
  if (!auth.ok) return auth.response;

  const { sessionId } = await params;
  const session = await prisma.indefiniteSession.findUnique({
    where: { id: sessionId },
    include: { agent: { select: { id: true, name: true, ownerId: true } } },
  });
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (session.agent.ownerId !== auth.prismaUser.id) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: session.id,
    agentId: session.agentId,
    agentName: session.agent.name,
    status: session.status,
    startedAt: session.startedAt,
    endedAt: session.endedAt,
    lastHeartbeatAt: session.lastHeartbeatAt,
    iterationCount: session.iterationCount,
    sessionSpend: session.sessionSpend,
    failureReason: session.failureReason,
  });
}
