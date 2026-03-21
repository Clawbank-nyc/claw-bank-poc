"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONTROL_PLANE_API_BASE } from "@/lib/control-plane-api";

const API_BASE = CONTROL_PLANE_API_BASE;

export default function MarketplaceAdminPage() {
  const [agents, setAgents] = useState<{ id: string; name: string; description?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const orgId = "org_default";
    fetch(`${API_BASE}/agents?organizationId=${encodeURIComponent(orgId)}`)
      .then((r) => r.json())
      .then((data) => setAgents(Array.isArray(data) ? data : []))
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load agents"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Control Plane — Agents</h1>
          <p className="text-[var(--text-muted)] text-sm mt-1">
            Create and manage agents. Execution runs on the configured runtime (e.g. Bedrock AgentCore).
          </p>
        </div>
        <Link href="/marketplace/admin/agents/new" className="btn btn-primary">
          Create Agent
        </Link>
      </div>

      {error && (
        <div className="card border-term-red/50 text-term-red mb-6">
          <p className="text-sm">{error}</p>
          <p className="text-xs mt-2 text-[var(--text-muted)]">
            Ensure the NestJS backend is running: <code className="bg-[var(--bg-pane)] px-1 rounded">cd backend && npm run start:dev</code>
          </p>
        </div>
      )}

      {loading ? (
        <p className="text-[var(--text-muted)]">Loading agents…</p>
      ) : agents.length === 0 ? (
        <div className="card text-center py-12">
          <p className="text-[var(--text-muted)] mb-4">No agents yet.</p>
          <Link href="/marketplace/admin/agents/new" className="btn btn-primary">
            Create your first agent
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {agents.map((a) => (
            <li key={a.id}>
              <Link
                href={`/marketplace/admin/agents/${a.id}`}
                className="card block hover:border-[var(--accent-purple)]/40 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-white">{a.name}</h2>
                    {a.description && (
                      <p className="text-sm text-[var(--text-muted)] mt-0.5">{a.description}</p>
                    )}
                  </div>
                  <span className="text-xs text-[var(--text-muted)] font-mono">{a.id}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-12 flex gap-4 text-sm">
        <Link href="/marketplace/admin/runs" className="text-[var(--accent-purple)] hover:underline">
          Run history
        </Link>
        <Link href="/marketplace/admin/billing" className="text-[var(--accent-purple)] hover:underline">
          Billing & usage
        </Link>
        <Link href="/" className="text-[var(--text-muted)] hover:underline">
          ← Back to app
        </Link>
      </div>
    </div>
  );
}
