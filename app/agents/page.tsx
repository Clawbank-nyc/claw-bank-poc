"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Agent = {
  id: string;
  name: string;
  description: string | null;
  listing: { id: string; isFree: boolean } | null;
  owner: { name: string };
};

export default function MyAgentsPage() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then(setAgents)
      .finally(() => setLoading(false));
  }, []);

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

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-400">Loading agents…</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">My Agents</h1>
        <Link href="/agents/new" className="btn btn-primary">
          Create Agent
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {agents.map((a) => (
          <Link
            key={a.id}
            href={`/agents/${a.id}`}
            className="card hover:border-claw-accent/50 transition block no-underline hover:no-underline"
          >
            <h3 className="font-semibold text-lg">{a.name}</h3>
            <p className="text-slate-400 text-sm mt-1 line-clamp-2">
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
              <span className="text-xs text-slate-500">
                {a.listing ? "Published" : "Draft"}
              </span>
              {!a.listing && (
                <Link
                  href={`/agents/${a.id}/publish`}
                  className="text-xs text-claw-accent hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  Publish →
                </Link>
              )}
            </div>
          </Link>
        ))}
      </div>
      {agents.length === 0 && (
        <div className="card text-center text-slate-400 py-12">
          You have no agents.{" "}
          <Link href="/agents/new" className="text-claw-accent hover:underline">
            Create your first agent
          </Link>
          .
        </div>
      )}
    </div>
  );
}
