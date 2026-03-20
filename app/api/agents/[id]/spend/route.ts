import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Per-agent spend: total (all time) and session (current active session). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  const [totalResult, activeSession] = await Promise.all([
    prisma.usageLog.aggregate({
      where: { agentId },
      _sum: { cost: true },
    }),
    prisma.indefiniteSession.findFirst({
      where: {
        agentId,
        status: { in: ["running", "paused", "starting", "stopping"] },
      },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  const totalSpend = totalResult._sum.cost ?? 0;
  const sessionSpend = activeSession
    ? activeSession.sessionSpend
    : 0;

  return NextResponse.json({
    totalSpend,
    sessionSpend,
    sessionId: activeSession?.id ?? null,
    sessionStatus: activeSession?.status ?? null,
  });
}
