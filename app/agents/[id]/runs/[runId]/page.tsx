"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";

type Run = {
  id: string;
  agentId: string;
  agentName: string;
  status: string;
  triggerMessage: string | null;
  startedAt: string;
  completedAt: string | null;
  totalCost: number;
  currentStep: string | null;
  error: string | null;
  logs: { at: string; message: string; cost?: number }[];
};

export default function AgentRunLogsPage() {
  const params = useParams();
  const id = params.id as string;
  const runId = params.runId as string;
  const [run, setRun] = useState<Run | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!runId) return;
    function poll() {
      fetch(`/api/runs/${runId}`)
        .then((r) => r.json())
        .then((data) => {
          if (data.error) return;
          setRun(data);
        })
        .finally(() => setLoading(false));
    }
    poll();
    const interval = setInterval(poll, 1500);
    return () => clearInterval(interval);
  }, [runId]);

  if (loading && !run) return <div className="text-slate-400">Loading run…</div>;
  if (!run) return <div className="text-red-400">Run not found.</div>;

  const isLive = run.status === "running";

  return (
    <div className="max-w-3xl">
      <Link
        href={`/agents/${id}`}
        className="text-slate-400 hover:text-white mb-6 inline-block"
      >
        ← Back to agent
      </Link>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{run.agentName} — Run</h1>
          <p className="text-slate-400 text-sm mt-1">
            Started {new Date(run.startedAt).toLocaleString()}
            {run.completedAt &&
              ` · Finished ${new Date(run.completedAt).toLocaleString()}`}
          </p>
        </div>
        <div className="text-right">
          <span
            className={`inline-block px-3 py-1 rounded-full text-sm font-medium ${
              run.status === "running"
                ? "bg-amber-500/20 text-amber-400"
                : run.status === "completed"
                  ? "bg-green-500/20 text-green-400"
                  : "bg-red-500/20 text-red-400"
            }`}
          >
            {run.status}
          </span>
          <p className="text-claw-accent font-semibold mt-2">
            Spent: ${run.totalCost.toFixed(4)}
          </p>
        </div>
      </div>

      {run.currentStep && isLive && (
        <div className="card border-claw-accent/30 bg-claw-accent/5 mb-6">
          <p className="text-sm text-slate-400 mb-1">Currently</p>
          <p className="text-claw-accent">{run.currentStep}</p>
        </div>
      )}

      {run.error && (
        <div className="card border-red-500/50 text-red-400 mb-6">{run.error}</div>
      )}

      <div className="card">
        <h2 className="font-semibold mb-4">Log</h2>
        <ul className="space-y-3">
          {run.logs.map((entry, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="text-slate-500 shrink-0">
                {new Date(entry.at).toLocaleTimeString()}
              </span>
              <span className="text-slate-300">{entry.message}</span>
              {entry.cost != null && entry.cost > 0 && (
                <span className="text-claw-accent shrink-0">
                  ${entry.cost.toFixed(4)}
                </span>
              )}
            </li>
          ))}
        </ul>
        {run.logs.length === 0 && (
          <p className="text-slate-500 text-sm">No log entries yet.</p>
        )}
      </div>
    </div>
  );
}
