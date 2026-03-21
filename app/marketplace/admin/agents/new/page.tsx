"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { parseAgentSpec } from "@/lib/agent-spec";
import { backendFetch } from "@/lib/backend-api";

const DEFAULT_SPEC = {
  version: "1.0" as const,
  agentName: "",
  description: "",
  systemInstructions: "",
  model: {
    provider: "openai" as const,
    modelName: "gpt-4o",
    modelApiKeyRef: null as { ref: string; key?: string } | null,
    temperature: 0.7,
    maxOutputTokens: 4096,
  },
  toolPermissions: [],
  triggers: [],
  budget: { maxSpendPerRunCents: 500, maxTokensPerRun: 10000 },
  outputChannels: [{ type: "ui" as const }],
};

export default function NewControlPlaneAgentPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [specJson, setSpecJson] = useState(JSON.stringify(DEFAULT_SPEC, null, 2));
  const [validating, setValidating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [validationResult, setValidationResult] = useState<{ valid: boolean; errors?: unknown } | null>(null);

  const handleValidate = () => {
    setError("");
    setValidationResult(null);
    setValidating(true);
    try {
      const spec = JSON.parse(specJson);
      const parsed = parseAgentSpec(spec);
      if (parsed.success) {
        setValidationResult({ valid: true });
      } else {
        setValidationResult({ valid: false, errors: parsed.error.errors });
      }
    } catch (e) {
      setValidationResult({ valid: false, errors: [{ message: "Invalid JSON" }] });
    }
    setValidating(false);
  };

  const handleCreate = async () => {
    setError("");
    let spec: unknown;
    try {
      spec = JSON.parse(specJson);
    } catch {
      setError("Invalid JSON");
      return;
    }
    const parsed = parseAgentSpec(spec);
    if (!parsed.success) {
      setError("Invalid AgentSpec: " + JSON.stringify(parsed.error.errors));
      return;
    }
    setCreating(true);
    try {
      const d = parsed.data as {
        agentName?: string;
        description?: string;
        systemInstructions?: string;
        model?: { modelName?: string };
      };
      const res = await backendFetch("/agents", {
        method: "POST",
        body: JSON.stringify({
          name: name || d.agentName || "Agent",
          description: description || d.description || undefined,
          systemPrompt:
            d.systemInstructions?.trim() ||
            "You are a helpful assistant. Answer clearly and safely.",
          vertexModel:
            d.model?.modelName && d.model.modelName.startsWith("gemini")
              ? d.model.modelName
              : "gemini-1.5-flash-002",
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(
          (Array.isArray(data.message) ? data.message.join(", ") : data.message) ||
            "Failed to create agent"
        );
      router.push("/marketplace/admin");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create agent");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="mb-6">
        <Link href="/marketplace/admin" className="text-[var(--text-muted)] hover:text-white text-sm">
          ← Agents
        </Link>
      </div>
      <h1 className="text-2xl font-bold text-white mb-2">Create Agent (Control Plane)</h1>
      <p className="text-[var(--text-muted)] text-sm mb-8">
        Define an agent with the canonical AgentSpec. No raw secrets — use secret references only.
      </p>

      <div className="space-y-6">
        <div className="card">
          <label className="block text-sm font-medium text-[var(--text)] mb-2">Name</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Weekly Market Analyst"
          />
        </div>
        <div className="card">
          <label className="block text-sm font-medium text-[var(--text)] mb-2">Description</label>
          <input
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description"
          />
        </div>
        <div className="card">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-[var(--text)]">AgentSpec (JSON)</label>
            <div className="flex gap-2">
              <button type="button" className="btn btn-secondary text-sm" onClick={handleValidate} disabled={validating}>
                {validating ? "Validating…" : "Validate"}
              </button>
            </div>
          </div>
          <textarea
            className="input font-mono text-xs min-h-[320px]"
            value={specJson}
            onChange={(e) => setSpecJson(e.target.value)}
            spellCheck={false}
          />
          {validationResult && (
            <div className={`mt-2 text-sm ${validationResult.valid ? "text-term-green" : "text-term-red"}`}>
              {validationResult.valid ? "Valid AgentSpec." : JSON.stringify(validationResult.errors)}
            </div>
          )}
        </div>

        {error && <div className="card border-term-red/50 text-term-red text-sm">{error}</div>}

        <div className="flex gap-3">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleCreate}
            disabled={creating}
          >
            {creating ? "Creating…" : "Create Agent"}
          </button>
          <Link href="/marketplace/admin" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </div>
    </div>
  );
}
