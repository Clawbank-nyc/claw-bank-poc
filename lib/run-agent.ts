import { prisma } from "./db";
import { executeAgent } from "./agent-execution";

export type RunLogEntry = {
  at: string; // ISO timestamp
  message: string;
  cost?: number;
};

async function appendRunLog(
  runId: string,
  entry: RunLogEntry,
  update: { totalCost?: number; currentStep?: string | null; status?: string; completedAt?: Date; error?: string }
) {
  const run = await prisma.agentRun.findUnique({ where: { id: runId } });
  if (!run) return;
  const logs: RunLogEntry[] = run.logs ? (JSON.parse(run.logs) as RunLogEntry[]) : [];
  logs.push(entry);
  await prisma.agentRun.update({
    where: { id: runId },
    data: {
      logs: JSON.stringify(logs),
      totalCost: update.totalCost ?? run.totalCost,
      currentStep: update.currentStep !== undefined ? update.currentStep : run.currentStep,
      status: update.status ?? run.status,
      completedAt: update.completedAt ?? run.completedAt,
      error: update.error ?? run.error,
    },
  });
}

/** Run the agent in the background and stream natural-language logs to the run. */
export async function runAgentInBackground(runId: string): Promise<void> {
  const run = await prisma.agentRun.findUnique({
    where: { id: runId },
    include: { agent: true },
  });
  if (!run || run.status !== "running") return;

  const agentId = run.agentId;
  const agentName = run.agent.name;
  const triggerMessage =
    run.triggerMessage ||
    "Carry out your assigned role. Report briefly what you are doing.";

  try {
    await appendRunLog(
      runId,
      {
        at: new Date().toISOString(),
        message: `Started running as "${agentName}". ${run.triggerMessage ? "Using your trigger message." : "Executing default role."}`,
      },
      { currentStep: "Starting workflow" }
    );

    await appendRunLog(
      runId,
      { at: new Date().toISOString(), message: "Running workflow steps…" },
      { currentStep: "Executing steps" }
    );

    const result = await executeAgent(
      agentId,
      0,
      { message: triggerMessage },
      { id: "run-" + runId, type: "user" }
    );

    const usageLogs = await prisma.usageLog.findMany({
      where: { consumerId: "run-" + runId },
    });
    const cost = usageLogs.reduce((s, u) => s + u.cost, 0);

    const runUpdated = await prisma.agentRun.findUnique({ where: { id: runId } });
    const totalCost = (runUpdated?.totalCost ?? 0) + cost;

    await appendRunLog(
      runId,
      {
        at: new Date().toISOString(),
        message: `Finished. Used ${result.inputTokens ?? 0} input tokens and ${result.outputTokens ?? 0} output tokens${
          result.cacheReadTokens
            ? ` (${result.cacheReadTokens} input tokens read from cache)`
            : ""
        }.`,
        cost,
      },
      { totalCost, currentStep: null, status: "completed", completedAt: new Date() }
    );

    await appendRunLog(
      runId,
      {
        at: new Date().toISOString(),
        message: `Run complete. Total spend so far: $${totalCost.toFixed(4)}.`,
      },
      {}
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Run failed";
    await appendRunLog(
      runId,
      { at: new Date().toISOString(), message: `Error: ${message}` },
      { currentStep: null, status: "failed", completedAt: new Date(), error: message }
    );
  }
}
