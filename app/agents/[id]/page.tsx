"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { backendFetch } from "@/lib/backend-api";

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

type Spend = {
  totalSpend: number;
  sessionSpend: number;
  sessionId: string | null;
  sessionStatus: string | null;
};

type Session = {
  id: string;
  status: string;
  startedAt: string;
  lastHeartbeatAt: string;
  iterationCount: number;
  sessionSpend: number;
  failureReason: string | null;
} | null;

const POLL_MS = 4000;

export default function AgentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [spend, setSpend] = useState<Spend | null>(null);
  const [session, setSession] = useState<Session>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [runStarting, setRunStarting] = useState(false);
  const [indefiniteAction, setIndefiniteAction] = useState<string | null>(null);

  const fetchAgent = useCallback(() => {
    return backendFetch(`/agents/${id}`).then(async (r) => {
      const data = await r.json();
      if (!r.ok) {
        setAgent(null);
        return;
      }
      setAgent(data);
    });
  }, [id]);

  const fetchSpend = useCallback(() => {
    fetch(`/api/agents/${id}/spend`)
      .then((r) => r.json())
      .then((data) =>
        data.error ? null : setSpend({
          totalSpend: data.totalSpend ?? 0,
          sessionSpend: data.sessionSpend ?? 0,
          sessionId: data.sessionId ?? null,
          sessionStatus: data.sessionStatus ?? null,
        })
      );
  }, [id]);

  const fetchSession = useCallback(() => {
    fetch(`/api/agents/${id}/indefinite`)
      .then((r) => r.json())
      .then((data) => setSession(data.session ?? null));
  }, [id]);

  useEffect(() => {
    fetchAgent().finally(() => setLoading(false));
  }, [fetchAgent]);

  useEffect(() => {
    fetchSpend();
    fetchSession();
  }, [fetchSpend, fetchSession]);

  useEffect(() => {
    if (!session || session.status === "stopped" || session.status === "failed")
      return;
    const t = setInterval(() => {
      fetchSpend();
      fetchSession();
    }, POLL_MS);
    return () => clearInterval(t);
  }, [session?.id, session?.status, fetchSpend, fetchSession]);

  useEffect(() => {
    if (spend?.sessionId) fetchSession();
  }, [spend?.sessionId, fetchSession]);

  async function handleRun() {
    setRunStarting(true);
    try {
      const res = await backendFetch(`/agents/${id}/run`, {
        method: "POST",
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.message || data.error || "Failed to start run");
      router.push(`/agents/${id}/runs/${data.runId}`);
    } catch (_) {
      setRunStarting(false);
    }
  }

  async function handleIndefiniteStart() {
    setIndefiniteAction("start");
    try {
      const res = await fetch(`/api/agents/${id}/indefinite/start`, {
        method: "POST",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to start");
      }
      fetchSession();
      fetchSpend();
    } catch (_) {
      setIndefiniteAction(null);
      return;
    }
    setIndefiniteAction(null);
  }

  async function handleIndefinitePause() {
    setIndefiniteAction("pause");
    try {
      await fetch(`/api/agents/${id}/indefinite/pause`, { method: "POST" });
      fetchSession();
    } finally {
      setIndefiniteAction(null);
    }
  }

  async function handleIndefiniteResume() {
    setIndefiniteAction("resume");
    try {
      await fetch(`/api/agents/${id}/indefinite/resume`, { method: "POST" });
      fetchSession();
    } finally {
      setIndefiniteAction(null);
    }
  }

  async function handleIndefiniteStop() {
    setIndefiniteAction("stop");
    try {
      await fetch(`/api/agents/${id}/indefinite/stop`, { method: "POST" });
      fetchSession();
      fetchSpend();
    } finally {
      setIndefiniteAction(null);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await backendFetch(`/agents/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || data.error || "Failed to delete");
      }
      router.push("/agents");
    } catch (e) {
      setDeleteError(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) return <div className="text-term-muted">Loading…</div>;
  if (!agent) return <div className="text-term-red">Agent not found.</div>;

  const totalSpend = spend?.totalSpend ?? 0;
  const sessionSpend = spend?.sessionSpend ?? 0;

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-6 mb-6">
        <div className="flex-1 min-w-0">
          <h1 className="text-3xl font-bold text-term-text">{agent.name}</h1>
          {agent.description && (
            <p className="text-term-muted mt-1">{agent.description}</p>
          )}
        </div>
        <div className="card shrink-0 w-full sm:w-auto sm:min-w-[200px]">
          <h2 className="text-xs font-medium uppercase tracking-wider text-term-muted mb-2">
            Spending
          </h2>
          <p className="text-term-text font-medium">
            Total spend: <span className="text-term-cyan">${totalSpend.toFixed(4)}</span>
          </p>
          <p className="text-term-text font-medium mt-1">
            Session spend: <span className="text-term-green">${sessionSpend.toFixed(4)}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleRun}
          disabled={runStarting}
        >
          {runStarting ? "Starting…" : "Run"}
        </button>
        <Link href={`/agents/${id}/edit`} className="btn btn-secondary">
          Edit
        </Link>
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

      <div className="card mb-6">
        <h2 className="font-semibold text-term-text mb-1">Run indefinitely</h2>
        <p className="text-term-muted text-sm mb-4">
          Keep running this agent in a loop until you stop. Total spend and session spend are shown above.
        </p>
        {!session || session.status === "stopped" || session.status === "failed" ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleIndefiniteStart}
            disabled={indefiniteAction === "start"}
          >
            {indefiniteAction === "start" ? "Starting…" : "Start"}
          </button>
        ) : (
          <div className="flex flex-wrap gap-2 items-center">
            <span
              className={
                session.status === "paused"
                  ? "badge badge-paused"
                  : "badge badge-running"
              }
            >
              {session.status === "paused" ? "Paused" : "Running"}
            </span>
            <span className="text-term-muted text-sm">
              {session.iterationCount} iterations · ${session.sessionSpend.toFixed(4)} this session
            </span>
            {session.status === "running" && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleIndefinitePause}
                disabled={!!indefiniteAction}
              >
                Pause
              </button>
            )}
            {session.status === "paused" && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleIndefiniteResume}
                disabled={!!indefiniteAction}
              >
                Resume
              </button>
            )}
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleIndefiniteStop}
              disabled={!!indefiniteAction}
            >
              Stop
            </button>
          </div>
        )}
        {session?.status === "failed" && session.failureReason && (
          <p className="text-term-red text-sm mt-2">
            Failed: {session.failureReason}
          </p>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card">
          <h2 className="font-semibold mb-2 text-term-text">System prompt</h2>
          <pre className="text-sm text-term-muted whitespace-pre-wrap font-mono">
            {agent.systemPrompt}
          </pre>
        </div>
        <div className="card">
          <h2 className="font-semibold mb-2 text-term-text">Workflow</h2>
          <pre className="text-sm text-term-muted whitespace-pre-wrap font-mono overflow-auto max-h-64">
            {agent.workflow}
          </pre>
        </div>
      </div>
      {agent.config && (
        <div className="card mt-6">
          <h2 className="font-semibold mb-2 text-term-text">Config summary</h2>
          <ConfigSummary configJson={agent.config} />
        </div>
      )}
      <div className="mt-6 flex gap-4 flex-wrap">
        <Link href={`/agents/${id}/wallet`} className="text-term-cyan hover:underline">
          Wallets &amp; payments →
        </Link>
      </div>

      <div className="mt-12 pt-8 border-t border-term-border">
        <h2 className="font-semibold text-term-muted mb-2">Danger zone</h2>
        {!confirmDelete ? (
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setConfirmDelete(true)}
          >
            Delete agent
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-term-muted">
              Permanently delete this agent? Versions, wallets, and listing will be removed. This cannot be undone.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="btn bg-term-red text-white border-term-red hover:opacity-90"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? "Deleting…" : "Yes, delete"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setConfirmDelete(false);
                  setDeleteError(null);
                }}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
            {deleteError && (
              <p className="text-term-red text-sm">{deleteError}</p>
            )}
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
      <ul className="text-sm text-term-muted space-y-1">
        {model && (
          <li>
            Model: {String(model.provider)} / {String(model.modelId)}
          </li>
        )}
        {wallet && (
          <li>
            Wallets: max {String(wallet.maxWalletsAllowed)}, daily cap $
            {String(wallet.dailySpendCapUsd)}
          </li>
        )}
        {pricing && (
          <li>
            Cost of use:{" "}
            {pricing.isFree ? "Free" : `$${String(pricing.pricePerRequest)}/req + context`}
          </li>
        )}
        {memory && (
          <li>
            Memory: {String(memory.mode)}, {String(memory.maxContextTokens)} ctx
            tokens
          </li>
        )}
        {security && (
          <li>Access: {String(security.callerPolicy)}</li>
        )}
      </ul>
    );
  } catch {
    return <span className="text-term-muted">Invalid config JSON</span>;
  }
}
