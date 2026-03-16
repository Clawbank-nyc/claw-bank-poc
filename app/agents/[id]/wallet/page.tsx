"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import type { RevenueSplitEntry } from "@/lib/agent-config";

type Agent = { id: string; name: string; config: string | null };

type WalletItem = {
  id: string;
  publicKey: string;
  label: string | null;
  createdAt: string;
  balanceSol: number;
};

export default function AgentWalletPage() {
  const params = useParams();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [wallets, setWallets] = useState<WalletItem[]>([]);
  const [maxWalletsAllowed, setMaxWalletsAllowed] = useState(1);
  const [canCreateMore, setCanCreateMore] = useState(false);
  const [primaryWalletId, setPrimaryWalletId] = useState<string | null>(null);
  const [revenueSplit, setRevenueSplit] = useState<RevenueSplitEntry[]>([]);
  const [expenseWalletOrder, setExpenseWalletOrder] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addWalletLoading, setAddWalletLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const [agentRes, walletRes] = await Promise.all([
        fetch(`/api/agents/${id}`),
        fetch(`/api/wallet?agentId=${encodeURIComponent(id)}`),
      ]);
      const agentData = await agentRes.json();
      const walletData = await walletRes.json();
      if (!agentRes.ok || agentData.error) throw new Error("Failed to load agent");
      if (!walletRes.ok) throw new Error(walletData.error || "Failed to load wallets");

      const walletList = walletData.wallets ?? [];
      setAgent(agentData);
      setWallets(walletList);
      setMaxWalletsAllowed(walletData.maxWalletsAllowed ?? 1);
      setCanCreateMore(walletData.canCreateMore ?? false);

      let primary: string | null = null;
      let split: RevenueSplitEntry[] = [];
      let order: string[] = [];

      if (agentData.config) {
        try {
          const c = JSON.parse(agentData.config) as {
            wallet?: {
              primaryWalletId?: string | null;
              revenueSplit?: RevenueSplitEntry[];
              expenseWalletOrder?: string[];
            };
          };
          const w = c.wallet;
          if (w) {
            primary = w.primaryWalletId ?? null;
            split = Array.isArray(w.revenueSplit) ? w.revenueSplit : [];
            order = Array.isArray(w.expenseWalletOrder) ? w.expenseWalletOrder : [];
          }
        } catch (_) {}
      }
      if (!primary && walletList[0]) primary = walletList[0].id;
      if (order.length === 0 && walletList.length > 0) order = walletList.map((x: WalletItem) => x.id);
      if (split.length === 0 && primary) split = [{ walletId: primary, percentage: 100 }];

      setPrimaryWalletId(primary);
      setRevenueSplit(split);
      setExpenseWalletOrder(order);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (id) loadData();
  }, [id]);

  const revenueSum = revenueSplit.reduce((s, e) => s + e.percentage, 0);

  async function addWallet() {
    setAddWalletLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add wallet");
      await loadData();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add wallet");
    } finally {
      setAddWalletLoading(false);
    }
  }

  async function saveConfig() {
    if (!agent?.config) return;
    setSaving(true);
    setError(null);
    try {
      const config = JSON.parse(agent.config) as Record<string, unknown>;
      const wallet = (config.wallet ?? {}) as Record<string, unknown>;
      config.wallet = {
        ...wallet,
        primaryWalletId: primaryWalletId ?? undefined,
        revenueSplit: revenueSplit.filter((e) => e.percentage > 0),
        expenseWalletOrder,
      };
      const res = await fetch(`/api/agents/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      if (!res.ok) throw new Error("Failed to save");
      setAgent((a) => (a ? { ...a, config: JSON.stringify(config) } : null));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  function setRevenueForWallet(walletId: string, percentage: number) {
    setRevenueSplit((prev) => {
      const rest = prev.filter((e) => e.walletId !== walletId);
      if (percentage <= 0) return rest;
      return [...rest, { walletId, percentage }];
    });
  }

  function moveExpenseOrder(walletId: string, dir: "up" | "down") {
    setExpenseWalletOrder((prev) => {
      const i = prev.indexOf(walletId);
      if (i < 0) return prev;
      const next = [...prev];
      const j = dir === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= next.length) return next;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  if (!agent) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="max-w-2xl">
      <Link href={`/agents/${id}`} className="text-slate-400 hover:text-white mb-6 inline-block">
        ← Back to agent
      </Link>
      <h1 className="text-3xl font-bold mb-2">Wallets &amp; payments</h1>
      <p className="text-slate-400 mb-8">
        All monetary settings for this agent. Wallets were created when you created the agent.
        Configure which wallet receives payments and how expenses are paid (with fallback order).
      </p>

      {error && (
        <div className="card border-red-500/50 text-red-400 text-sm mb-4">{error}</div>
      )}

      {loading ? (
        <p className="text-slate-400">Loading…</p>
      ) : (
        <div className="space-y-8">
          {/* Wallets list */}
          <section className="card">
            <h2 className="font-semibold text-lg mb-3">Wallets</h2>
            <p className="text-sm text-slate-400 mb-4">
              {wallets.length} / {maxWalletsAllowed} wallets. Primary receives deposits when others use this agent.
            </p>
            <ul className="space-y-3">
              {wallets.map((w) => (
                <li key={w.id} className="flex justify-between items-center p-3 rounded-lg bg-claw-primary/50">
                  <div>
                    <span className="font-medium">{w.label || w.id.slice(0, 8)}</span>
                    <span className="text-claw-accent ml-2">{w.balanceSol} SOL</span>
                    <p className="font-mono text-xs text-slate-500 mt-0.5">{w.publicKey}</p>
                  </div>
                  {primaryWalletId === w.id && (
                    <span className="text-xs bg-claw-accent/20 text-claw-accent px-2 py-1 rounded">Primary</span>
                  )}
                </li>
              ))}
            </ul>
            {canCreateMore && (
              <button
                type="button"
                className="btn btn-primary mt-4"
                onClick={addWallet}
                disabled={addWalletLoading}
              >
                {addWalletLoading ? "Adding…" : "Add wallet"}
              </button>
            )}
            {!canCreateMore && wallets.length > 0 && (
              <p className="text-slate-500 text-sm mt-4">
                At wallet limit ({maxWalletsAllowed}). Increase &quot;Max wallets allowed&quot; in agent config to add more.
              </p>
            )}
          </section>

          {/* Primary wallet */}
          <section className="card">
            <h2 className="font-semibold text-lg mb-2">Primary wallet (deposits)</h2>
            <p className="text-sm text-slate-400 mb-3">
              When other agents or users pay to use this agent, revenue is deposited here (or split below).
            </p>
            <select
              className="input max-w-md"
              value={primaryWalletId ?? ""}
              onChange={(e) => setPrimaryWalletId(e.target.value || null)}
            >
              <option value="">— Select —</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>{w.label || w.id.slice(0, 8)}</option>
              ))}
            </select>
          </section>

          {/* Revenue split */}
          <section className="card">
            <h2 className="font-semibold text-lg mb-2">Revenue split (%)</h2>
            <p className="text-sm text-slate-400 mb-3">
              Split incoming payments across wallets by percentage (should sum to 100).
            </p>
            <div className="space-y-2">
              {wallets.map((w) => (
                <div key={w.id} className="flex items-center gap-3">
                  <span className="w-32 truncate text-sm">{w.label || w.id.slice(0, 8)}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    className="input w-20"
                    value={revenueSplit.find((e) => e.walletId === w.id)?.percentage ?? 0}
                    onChange={(e) => setRevenueForWallet(w.id, parseFloat(e.target.value) || 0)}
                  />
                  <span className="text-slate-500 text-sm">%</span>
                </div>
              ))}
            </div>
            <p className={`text-sm mt-2 ${revenueSum === 100 ? "text-green-400" : "text-amber-500"}`}>
              Total: {revenueSum}%
            </p>
          </section>

          {/* Expense hierarchy */}
          <section className="card">
            <h2 className="font-semibold text-lg mb-2">Expense order (fallback hierarchy)</h2>
            <p className="text-sm text-slate-400 mb-3">
              When this agent pays (e.g. to another agent or for LLM), wallets are tried in this order. First with sufficient balance is used.
            </p>
            <ul className="space-y-2">
              {expenseWalletOrder.length > 0 ? (
                expenseWalletOrder.map((walletId, idx) => {
                  const w = wallets.find((x) => x.id === walletId);
                  return (
                    <li key={walletId} className="flex items-center gap-2 p-2 rounded bg-claw-primary/50">
                      <span className="text-slate-500 w-6">{idx + 1}.</span>
                      <span className="flex-1">{w?.label || walletId.slice(0, 8)}</span>
                      <button
                        type="button"
                        className="btn btn-secondary text-xs py-1"
                        onClick={() => moveExpenseOrder(walletId, "up")}
                        disabled={idx === 0}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary text-xs py-1"
                        onClick={() => moveExpenseOrder(walletId, "down")}
                        disabled={idx === expenseWalletOrder.length - 1}
                      >
                        ↓
                      </button>
                    </li>
                  );
                })
              ) : (
                <p className="text-slate-500 text-sm">Add wallets below to set order.</p>
              )}
            </ul>
            <div className="mt-3">
              {wallets.filter((w) => !expenseWalletOrder.includes(w.id)).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  className="btn btn-secondary text-sm mr-2 mb-2"
                  onClick={() => setExpenseWalletOrder((prev) => [...prev, w.id])}
                >
                  + {w.label || w.id.slice(0, 8)}
                </button>
              ))}
            </div>
          </section>

          <button
            type="button"
            className="btn btn-primary"
            onClick={saveConfig}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save config"}
          </button>
          {revenueSum !== 100 && revenueSplit.length > 0 && (
            <p className="text-amber-500 text-sm">Revenue split sums to {revenueSum}%; should be 100% for correct deposit routing.</p>
          )}
        </div>
      )}
    </div>
  );
}
