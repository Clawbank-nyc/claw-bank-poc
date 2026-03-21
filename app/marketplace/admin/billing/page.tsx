"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CONTROL_PLANE_API_BASE } from "@/lib/control-plane-api";

const API_BASE = CONTROL_PLANE_API_BASE;

export default function MarketplaceBillingPage() {
  const [summary, setSummary] = useState<{ totalCents?: number; eventCount?: number }>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/organizations/org_default/billing/summary`)
      .then((r) => r.json())
      .then(setSummary)
      .catch(() => setSummary({}))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="mb-6">
        <Link href="/marketplace/admin" className="text-[var(--text-muted)] hover:text-white text-sm">
          ← Agents
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-white mb-2">Billing & Usage</h1>
      <p className="text-[var(--text-muted)] text-sm mb-8">
        Platform fee and runtime usage. You are charged when runs execute, not when agents are created.
      </p>

      {loading ? (
        <p className="text-[var(--text-muted)]">Loading…</p>
      ) : (
        <div className="card">
          <div className="flex items-center justify-between">
            <span className="text-[var(--text-muted)]">Total (all time)</span>
            <span className="text-term-green font-semibold">
              ${((summary.totalCents ?? 0) / 100).toFixed(2)} USD
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)]">
            {summary.eventCount ?? 0} billing events
          </div>
        </div>
      )}

      <p className="text-sm text-[var(--text-muted)] mt-6">
        Use <code className="bg-[var(--bg-pane)] px-1 rounded">GET /api/organizations/:orgId/billing/events</code> and{" "}
        <code className="bg-[var(--bg-pane)] px-1 rounded">GET /api/organizations/:orgId/billing/usage</code> for details.
      </p>
    </div>
  );
}
