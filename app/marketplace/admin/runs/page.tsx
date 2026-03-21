"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONTROL_PLANE_API_BASE } from "@/lib/control-plane-api";

const API_BASE = CONTROL_PLANE_API_BASE;

export default function MarketplaceRunsPage() {
  const [runs, setRuns] = useState<Array<{ id: string; agentId: string; status: string; startedAt: string; resultSummary?: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/runs?organizationId=org_default`)
      .then((r) => r.json())
      .then((data) => setRuns(Array.isArray(data) ? data : []))
      .catch(() => setRuns([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="mb-6">
        <Link href="/marketplace/admin" className="text-[var(--text-muted)] hover:text-white text-sm">
          ← Agents
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-white mb-2">Run History</h1>
      <p className="text-[var(--text-muted)] text-sm mb-8">
        All runs for your organization. Click a run for details and logs.
      </p>

      {loading ? (
        <p className="text-[var(--text-muted)]">Loading…</p>
      ) : runs.length === 0 ? (
        <div className="card text-center py-12 text-[var(--text-muted)]">
          No runs yet. Create an agent and trigger a run from the API or trigger builder.
        </div>
      ) : (
        <ul className="space-y-3">
          {runs.map((r) => (
            <li key={r.id}>
              <Link href={`/marketplace/admin/runs/${r.id}`} className="card block hover:border-[var(--accent-purple)]/40">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono text-xs text-[var(--text-muted)]">{r.id}</span>
                    <p className="text-sm text-white mt-1">{r.status}</p>
                    {r.resultSummary && (
                      <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">{r.resultSummary}</p>
                    )}
                  </div>
                  <span className="text-xs text-[var(--text-muted)]">{new Date(r.startedAt).toLocaleString()}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
