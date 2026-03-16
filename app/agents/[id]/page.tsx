"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";

type Agent = {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  workflow: string;
  config: string | null;
  listing: { activeVersion: number } | null;
  versions: { version: number; name: string }[];
};

export default function AgentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [runStarting, setRunStarting] = useState(false);

  useEffect(() => {
    fetch(`/api/agents/${id}`)
      .then((r) => r.json())
      .then((data) => (data.error ? null : setAgent(data)))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleRun() {
    setRunStarting(true);
    try {
      const res = await fetch(`/api/agents/${id}/run`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to start run");
      router.push(`/agents/${id}/runs/${data.runId}`);
    } catch (_) {
      setRunStarting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/agents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete");
      }
      router.push("/agents");
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div className="text-slate-400">Loading…</div>;
  if (!agent) return <div className="text-red-400">Agent not found.</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold">{agent.name}</h1>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleRun}
            disabled={runStarting}
          >
            {runStarting ? "Starting…" : "Run"}
          </button>
          <Link href={`/agents/${id}/versions`} className="btn btn-secondary">
            Versions
          </Link>
          <Link href={`/agents/${id}/use`} className="btn btn-primary">
            Use
          </Link>
          {!agent.listing && (
            <Link href={`/agents/${id}/publish`} className="btn btn-primary">
              Publish
            </Link>
          )}
        </div>
      </div>
      {agent.description && (
        <p className="text-slate-400 mb-6">{agent.description}</p>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold mb-2">System prompt</h2>
          <pre className="text-sm text-slate-300 whitespace-pre-wrap font-mono">
            {agent.systemPrompt}
          </pre>
        </div>
        <div className="card">
          <h2 className="font-semibold mb-2">Workflow</h2>
          <pre className="text-sm text-slate-300 whitespace-pre-wrap font-mono overflow-auto max-h-64">
            {agent.workflow}
          </pre>
        </div>
      </div>
      {agent.config && (
        <div className="card mt-6">
          <h2 className="font-semibold mb-2">Config summary</h2>
          <ConfigSummary configJson={agent.config} />
        </div>
      )}
      <div className="mt-6 flex gap-4 flex-wrap">
        <Link href={`/agents/${id}/wallet`} className="text-claw-accent hover:underline">
          Wallets &amp; payments →
        </Link>
      </div>

      <div className="mt-12 pt-8 border-t border-slate-700/50">
        <h2 className="font-semibold text-slate-300 mb-2">Danger zone</h2>
        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn-secondary text-red-400 border-red-500/50 hover:border-red-500"
            onClick={() => setConfirmDelete(true)}
          >
            Delete agent
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-slate-400">
              Permanently delete this agent? Versions, wallets, and listing will be removed. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn btn-primary bg-red-600 hover:bg-red-700 text-white"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { setConfirmDelete(false); setDeleteError(null); }}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
            {deleteError && <p className="text-red-400 text-sm">{deleteError}</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function ConfigSummary({ configJson }: { configJson: string }) {
  try {
    const c = JSON.parse(configJson) as Record<string, unknown>;
    const model = c.model as Record<string, unknown> | undefined;
    const wallet = c.wallet as Record<string, unknown> | undefined;
    const pricing = c.pricing as Record<string, unknown> | undefined;
    const memory = c.memory as Record<string, unknown> | undefined;
    const security = c.security as Record<string, unknown> | undefined;
    return (
      <ul className="text-sm text-slate-300 space-y-1">
        {model && (
          <li>Model: {String(model.provider)} / {String(model.modelId)}</li>
        )}
        {wallet && (
          <li>Wallets: max {String(wallet.maxWalletsAllowed)}, daily cap ${String(wallet.dailySpendCapUsd)}</li>
        )}
        {pricing && (
          <li>Cost of use: {pricing.isFree ? "Free" : `$${String(pricing.pricePerRequest)}/req + context`}</li>
        )}
        {memory && (
          <li>Memory: {String(memory.mode)}, {String(memory.maxContextTokens)} ctx tokens</li>
        )}
        {security && (
          <li>Access: {String(security.callerPolicy)}</li>
        )}
      </ul>
    );
  } catch {
    return <span className="text-slate-500">Invalid config JSON</span>;
  }
}
