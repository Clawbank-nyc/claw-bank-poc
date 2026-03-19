/**
 * Durable indefinite-run worker: runs one "tick" per invocation.
 * - Reconciles stale sessions (heartbeat timeout -> failed).
 * - For each running session: run one agent iteration, update heartbeat and session spend.
 * - Stopping -> stopped; starting -> running then one iteration.
 * Invoke via cron (e.g. GET /api/cron/indefinite-worker) or a long-running script.
 */

import { prisma } from "./db";
import { executeAgent } from "./agent-execution";

const HEARTBEAT_TIMEOUT_MS = 2 * 60 * 1000; // 2 minutes

export async function runIndefiniteWorkerTick(): Promise<{
  reconciled: number;
  iterations: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let reconciled = 0;
  let iterations = 0;

  // 1) Reconcile: mark sessions that missed heartbeat as failed
  const staleCutoff = new Date(Date.now() - HEARTBEAT_TIMEOUT_MS);
  const stale = await prisma.indefiniteSession.findMany({
    where: {
      status: { in: ["running", "paused", "starting"] },
      lastHeartbeatAt: { lt: staleCutoff },
    },
  });
  for (const s of stale) {
    try {
      await prisma.indefiniteSession.update({
        where: { id: s.id },
        data: {
          status: "failed",
          endedAt: new Date(),
          failureReason: "heartbeat_timeout",
        },
      });
      reconciled++;
    } catch (e) {
      errors.push(`reconcile ${s.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 2) Process stopping -> stopped
  const stopping = await prisma.indefiniteSession.findMany({
    where: { status: "stopping" },
  });
  for (const s of stopping) {
    try {
      await prisma.indefiniteSession.update({
        where: { id: s.id },
        data: { status: "stopped", endedAt: new Date() },
      });
    } catch (e) {
      errors.push(`stop ${s.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // 3) Run one iteration for each "running" session (and transition "starting" -> "running")
  const active = await prisma.indefiniteSession.findMany({
    where: { status: { in: ["running", "starting"] } },
    include: { agent: true },
  });

  for (const session of active) {
    if (session.status === "starting") {
      await prisma.indefiniteSession.update({
        where: { id: session.id },
        data: { status: "running", lastHeartbeatAt: new Date() },
      });
    }

    const agentId = session.agentId;
    const triggerMessage =
      "Carry out your assigned role. Report briefly what you are doing. This is an indefinite run iteration.";

    try {
      await prisma.indefiniteSession.update({
        where: { id: session.id },
        data: { lastHeartbeatAt: new Date() },
      });

      await executeAgent(
        agentId,
        0,
        { message: triggerMessage },
        { id: "session-" + session.id, type: "user" },
        { sessionId: session.id }
      );

      const usageForSession = await prisma.usageLog.aggregate({
        where: { sessionId: session.id },
        _sum: { cost: true },
      });
      const sessionSpend = usageForSession._sum.cost ?? 0;

      await prisma.indefiniteSession.update({
        where: { id: session.id },
        data: {
          lastHeartbeatAt: new Date(),
          iterationCount: { increment: 1 },
          sessionSpend,
        },
      });
      iterations++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      errors.push(`session ${session.id}: ${message}`);
      await prisma.indefiniteSession.update({
        where: { id: session.id },
        data: {
          status: "failed",
          endedAt: new Date(),
          failureReason: message.slice(0, 500),
        },
      }).catch(() => {});
    }
  }

  return { reconciled, iterations, errors };
}
