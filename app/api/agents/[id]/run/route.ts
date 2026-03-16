import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { runAgentInBackground } from "@/lib/run-agent";

/** Start a background run. Returns runId immediately; run continues in background. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const agent = await prisma.agent.findUnique({ where: { id: agentId } });
  if (!agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });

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
