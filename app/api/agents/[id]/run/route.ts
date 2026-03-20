import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runAgentInBackground } from "@/lib/run-agent";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/** Start a background run. Returns runId immediately; run continues in background. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  const body = await req.json().catch(() => ({}));
  const triggerMessage =
    typeof body.message === "string" ? body.message : undefined;

  const run = await prisma.agentRun.create({
    data: {
      agentId,
      status: "running",
      triggerMessage: triggerMessage ?? null,
      logs: JSON.stringify([]),
      currentStep: "Starting…",
    },
  });

  void runAgentInBackground(run.id);

  return NextResponse.json({ runId: run.id });
}
