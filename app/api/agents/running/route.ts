import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";

/** List agents that have an active indefinite session (running/paused/starting). */
export async function GET() {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const sessions = await prisma.indefiniteSession.findMany({
    where: {
      status: { in: ["running", "paused", "starting"] },
      agent: { ownerId: session.prismaUser.id },
    },
    include: {
      agent: {
        select: {
          id: true,
          name: true,
          description: true,
          listing: { select: { id: true, isFree: true } },
          owner: { select: { name: true } },
        },
      },
    },
    orderBy: { startedAt: "desc" },
  });
  const running = sessions.map((s) => ({
    sessionId: s.id,
    status: s.status,
    startedAt: s.startedAt,
    lastHeartbeatAt: s.lastHeartbeatAt,
    iterationCount: s.iterationCount,
    sessionSpend: s.sessionSpend,
    agent: s.agent,
  }));
  return NextResponse.json({ running });
}
