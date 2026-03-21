"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { backendFetch } from "@/lib/backend-api";

type Agent = {
  id: string;
  name: string;
  description: string | null;
  systemPrompt: string;
  workflow: string;
  config: string | null;
};

export default function EditAgentPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [workflow, setWorkflow] = useState("");
  const [config, setConfig] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    backendFetch(`/agents/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.error || data.statusCode) {
          setAgent(null);
          return;
        }
        setAgent(data);
        setName(data.name);
        setDescription(data.description ?? "");
        setSystemPrompt(data.systemPrompt ?? "");
        setWorkflow(
          typeof data.workflow === "string"
            ? data.workflow
            : JSON.stringify(data.workflow ?? {}, null, 2)
        );
        setConfig(
          typeof data.config === "string"
            ? data.config
            : data.config != null
              ? JSON.stringify(JSON.parse(data.config), null, 2)
              : "{}"
        );
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agent) return;
    setSaving(true);
    setError(null);
    try {
      let configObj: Record<string, unknown> | null = null;
      if (config.trim()) {
        try {
          configObj = JSON.parse(config) as Record<string, unknown>;
        } catch {
          setError("Invalid JSON in config");
          setSaving(false);
          return;
        }
      }
      let workflowStr = workflow;
      if (workflow.trim()) {
        try {
          JSON.parse(workflow);
        } catch {
          setError("Invalid JSON in workflow");
          setSaving(false);
          return;
        }
      }
      const res = await backendFetch(`/agents/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim() || agent.name,
          description: description.trim() || null,
          systemPrompt: systemPrompt.trim() || agent.systemPrompt,
          workflow: workflowStr.trim() || agent.workflow,
          config: configObj,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        const msg = Array.isArray(data.message)
          ? data.message.join(", ")
          : data.message;
        throw new Error(
          msg || data.error?.message || data.error || "Failed to update"
        );
      }
      router.push(`/agents/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="text-term-muted">Loading…</div>;
  if (!agent) return <div className="text-term-red">Agent not found.</div>;

  return (
    <div className="max-w-2xl">
      <Link
        href={`/agents/${id}`}
        className="text-term-muted hover:text-term-cyan mb-6 inline-block"
      >
        ← Back to agent
      </Link>
      <h1 className="text-2xl font-bold text-term-text mb-2">Edit agent</h1>
      <p className="text-term-muted text-sm mb-6">
        Changes apply to your draft. They do not modify published versions. If
        this agent is running indefinitely, the current session keeps using
        the previous config until you stop and start again.
      </p>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-term-muted mb-1">
            Name
          </label>
          <input
            type="text"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-term-muted mb-1">
            Description (optional)
          </label>
          <textarea
            className="input min-h-[80px]"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-term-muted mb-1">
            System prompt
          </label>
          <textarea
            className="input min-h-[120px] font-mono text-sm"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-term-muted mb-1">
            Workflow (JSON)
          </label>
          <textarea
            className="input min-h-[160px] font-mono text-sm"
            value={workflow}
            onChange={(e) => setWorkflow(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-term-muted mb-1">
            Config (JSON)
          </label>
          <textarea
            className="input min-h-[200px] font-mono text-sm"
            value={config}
            onChange={(e) => setConfig(e.target.value)}
          />
        </div>
        {error && (
          <p className="text-term-red text-sm">{error}</p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </button>
          <Link href={`/agents/${id}`} className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
