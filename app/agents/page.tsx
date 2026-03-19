"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Agent = {
  id: string;
  name: string;
  description: string | null;
  listing: { id: string; isFree: boolean } | null;
  owner: { name: string };
};

type RunningItem = {
  sessionId: string;
  status: string;
  startedAt: string;
  lastHeartbeatAt: string;
  iterationCount: number;
  sessionSpend: number;
  agent: Agent;
};

const POLL_INTERVAL_MS = 5000;

export default function MyAgentsPage() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [running, setRunning] = useState<RunningItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningLoading, setRunningLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [actioning, setActioning] = useState<string | null>(null);

  const fetchAgents = useCallback(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then(setAgents)
      .finally(() => setLoading(false));
  }, []);

  const fetchRunning = useCallback(() => {
    setRunningLoading(true);
    fetch("/api/agents/running")
      .then((r) => r.json())
      .then((data) => setRunning(data.running ?? []))
      .finally(() => setRunningLoading(false));
  }, []);

  useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  useEffect(() => {
    fetchRunning();
    const t = setInterval(fetchRunning, POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, [fetchRunning]);

  const runningAgentIds = new Set(running.map((r) => r.agent.id));
  const otherAgents = agents.filter((a) => !runningAgentIds.has(a.id));

  async function handleRun(agentId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (runningId) return;
    setRunningId(agentId);
    try {
      const res = await fetch(`/api/agents/${agentId}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start run");
      router.push(`/agents/${agentId}/runs/${data.runId}`);
    } catch (_) {
      setRunningId(null);
    } finally {
      setRunningId(null);
    }
  }

  async function handlePause(agentId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setActioning(agentId);
    try {
      const res = await fetch(`/api/agents/${agentId}/indefinite/pause`, {
        method: "POST",
      });
      if (res.ok) fetchRunning();
    } finally {
      setActioning(null);
    }
  }

  async function handleStop(agentId: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setActioning(agentId);
    try {
      const res = await fetch(`/api/agents/${agentId}/indefinite/stop`, {
        method: "POST",
      });
      if (res.ok) fetchRunning();
    } finally {
      setActioning(null);
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12 text-term-muted">Loading agents…</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold text-term-text">My Agents</h1>
        <Link href="/agents/new" className="btn btn-primary">
          Create Agent
        </Link>
      </div>

      {running.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-medium uppercase tracking-wider text-term-muted mb-4">
            Running
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {running.map((r) => (
              <Link
                key={r.sessionId}
                href={`/agents/${r.agent.id}`}
                className="card card-running hover:border-term-green/50 transition block no-underline hover:no-underline"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-lg text-term-text">
                    {r.agent.name}
                  </h3>
                  <span
                    className={
                      r.status === "paused"
                        ? "badge badge-paused"
                        : "badge badge-running"
                    }
                  >
                    {r.status === "paused" ? "Paused" : "Running"}
                  </span>
                </div>
                <p className="text-term-muted text-sm mt-1 line-clamp-2">
                  {r.agent.description || "No description"}
                </p>
                <p className="text-term-green text-sm font-medium mt-2">
                  Session: ${r.sessionSpend.toFixed(4)} USDC
                </p>
                <p className="text-term-muted text-xs mt-1">
                  {r.iterationCount} iterations · since{" "}
                  {new Date(r.startedAt).toLocaleDateString()}
                </p>
                <div className="mt-4 flex flex-wrap gap-2 items-center">
                  {r.status === "running" && (
                    <button
                      type="button"
                      className="btn btn-secondary text-sm"
                      onClick={(e) => handlePause(r.agent.id, e)}
                      disabled={actioning === r.agent.id}
                    >
                      {actioning === r.agent.id ? "…" : "Pause"}
                    </button>
                  )}
                  {r.status === "paused" && (
                    <Link
                      href={`/agents/${r.agent.id}`}
                      className="btn btn-primary text-sm"
                      onClick={(e) => e.stopPropagation()}
                    >
                      Resume
                    </Link>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger text-sm"
                    onClick={(e) => handleStop(r.agent.id, e)}
                    disabled={actioning === r.agent.id}
                  >
                    Stop
                  </button>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        {running.length > 0 && (
          <h2 className="text-sm font-medium uppercase tracking-wider text-term-muted mb-4">
            All agents
          </h2>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {otherAgents.map((a) => (
            <Link
              key={a.id}
              href={`/agents/${a.id}`}
              className="card hover:border-term-purple/30 transition block no-underline hover:no-underline"
            >
              <h3 className="font-semibold text-lg text-term-text">{a.name}</h3>
              <p className="text-term-muted text-sm mt-1 line-clamp-2">
                {a.description || "No description"}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 items-center">
                <button
                  type="button"
                  className="btn btn-primary text-sm"
                  onClick={(e) => handleRun(a.id, e)}
                  disabled={!!runningId}
                >
                  {runningId === a.id ? "Starting…" : "Run"}
                </button>
                <span
                  className={
                    a.listing ? "badge badge-published" : "badge badge-draft"
                  }
                >
                  {a.listing ? "Published" : "Draft"}
                </span>
                {!a.listing && (
                  <Link
                    href={`/agents/${a.id}/publish`}
                    className="text-xs text-term-cyan hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    Publish →
                  </Link>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {agents.length === 0 && (
        <div className="card text-center text-term-muted py-12">
          You have no agents.{" "}
          <Link href="/agents/new" className="text-term-cyan hover:underline">
            Create your first agent
          </Link>
          .
        </div>
      )}
    </div>
  );
}
