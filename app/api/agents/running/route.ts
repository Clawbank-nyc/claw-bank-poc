import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/** List agents that have an active indefinite session (running/paused/starting). */
export async function GET() {
  const sessions = await prisma.indefiniteSession.findMany({
    where: { status: { in: ["running", "paused", "starting"] } },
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
