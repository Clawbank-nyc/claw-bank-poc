"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DEFAULT_AGENT_CONFIG,
  mergeConfig,
  type AgentConfig,
  LLM_PROVIDER_OPTIONS,
} from "@/lib/agent-config";
import { backendFetch } from "@/lib/backend-api";

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[11px] font-semibold uppercase tracking-wide text-term-muted mb-1.5">
      {children}
    </label>
  );
}

export default function NewAgentPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [config, setConfig] = useState<AgentConfig>(() =>
    mergeConfig({
      model: {
        ...DEFAULT_AGENT_CONFIG.model,
        provider: "vertex",
        modelId: "gemini-1.5-flash-002",
      },
    })
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateConfig = useCallback((partial: Partial<AgentConfig>) => {
    setConfig((c) => mergeConfig({ ...c, ...partial }));
  }, []);

  const handleCreate = async () => {
    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (config.model.provider === "vertex") {
      if (!config.model.modelId?.trim()) {
        setError("Enter a Gemini model ID (e.g. gemini-1.5-flash-002).");
        return;
      }
      if (!config.prompts?.systemPrompt?.trim()) {
        setError("System instructions are required for Vertex.");
        return;
      }
    }
    setLoading(true);
    setError("");
    try {
      const systemPrompt =
        config.prompts.systemPrompt.trim() ||
        "You are a helpful AI agent. Complete the task safely and clearly.";
      const workflow = JSON.stringify({
        steps: [],
        runtime: config.model.provider,
      });
      const res = await backendFetch("/agents", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
          systemPrompt,
          workflow,
          config,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          (Array.isArray(data.message) ? data.message.join(", ") : data.message) ||
            data.error ||
            "Failed to create agent"
        );
      }
      router.push(`/agents/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create agent");
    } finally {
      setLoading(false);
    }
  };

  const vertex = config.model.provider === "vertex";
  const needsBaseUrl =
    config.model.provider === "openai_compatible" ||
    config.model.provider === "runpod" ||
    config.model.provider === "ollama";

  return (
    <div className="max-w-2xl mx-auto pb-16">
      <div className="flex items-center gap-3 text-sm text-term-muted mb-6">
        <Link href="/agents" className="hover:text-term-cyan">
          ← My agents
        </Link>
        <span className="text-term-border">/</span>
        <span className="text-term-text">New agent</span>
      </div>

      <h1 className="text-3xl font-bold text-term-text mb-2">Create agent</h1>
      <p className="text-term-muted text-sm mb-8">
        Name your agent, describe what it should do, choose a model, and set instructions. Everything else stays
        on sensible defaults; expand advanced options if you need more control.
      </p>

      {error ? (
        <div className="mb-6 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-term-text">
          {error}
        </div>
      ) : null}

      <div className="space-y-8">
        <section className="card p-6">
          <h2 className="text-lg font-semibold text-term-text mb-4">Basics</h2>
          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <input
                className="input w-full"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Support triage bot"
              />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <textarea
                className="input w-full min-h-[88px] resize-y"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short summary for you and the marketplace"
                rows={3}
              />
            </div>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-semibold text-term-text mb-1">Instructions</h2>
          <p className="text-xs text-term-muted mb-4">
            Main system prompt sent to the model (and to Vertex when you use Gemini).
          </p>
          <textarea
            className="input w-full min-h-[160px] resize-y font-mono text-[13px]"
            value={config.prompts.systemPrompt}
            onChange={(e) =>
              updateConfig({
                prompts: { ...config.prompts, systemPrompt: e.target.value },
              })
            }
            placeholder="You are… What to optimize for, tone, constraints, output shape."
            rows={8}
          />
        </section>

        <section className="card p-6">
          <h2 className="text-lg font-semibold text-term-text mb-1">Model</h2>
          <p className="text-xs text-term-muted mb-4">
            {vertex ? (
              <>
                Runs on <strong className="text-term-text">Google Vertex AI</strong>. Use a published Gemini model id
                for your region.
              </>
            ) : (
              "Provider and model id are stored in the agent config for future runs."
            )}
          </p>
          <div className="space-y-4">
            <div>
              <Label>Provider</Label>
              <select
                className="input w-full"
                value={config.model.provider}
                onChange={(e) =>
                  updateConfig({
                    model: {
                      ...config.model,
                      provider: e.target.value as AgentConfig["model"]["provider"],
                    },
                  })
                }
              >
                {LLM_PROVIDER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Model ID</Label>
              {vertex ? (
                <>
                  <input
                    className="input w-full"
                    list="vertex-gemini-models"
                    value={config.model.modelId}
                    onChange={(e) =>
                      updateConfig({ model: { ...config.model, modelId: e.target.value } })
                    }
                    placeholder="gemini-1.5-flash-002"
                  />
                  <datalist id="vertex-gemini-models">
                    <option value="gemini-1.5-flash-002" />
                    <option value="gemini-1.5-pro-002" />
                    <option value="gemini-2.0-flash-001" />
                    <option value="gemini-2.0-flash-lite-001" />
                  </datalist>
                </>
              ) : (
                <input
                  className="input w-full"
                  value={config.model.modelId}
                  onChange={(e) =>
                    updateConfig({ model: { ...config.model, modelId: e.target.value } })
                  }
                  placeholder="Model name for this provider"
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Temperature</Label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={2}
                  className="input w-full"
                  value={config.model.temperature}
                  onChange={(e) =>
                    updateConfig({
                      model: {
                        ...config.model,
                        temperature: parseFloat(e.target.value) || 0,
                      },
                    })
                  }
                />
              </div>
              <div>
                <Label>Max output tokens</Label>
                <input
                  type="number"
                  min={1}
                  className="input w-full"
                  value={config.model.maxOutputTokens}
                  onChange={(e) =>
                    updateConfig({
                      model: {
                        ...config.model,
                        maxOutputTokens: parseInt(e.target.value, 10) || 4096,
                      },
                    })
                  }
                />
              </div>
            </div>
            {needsBaseUrl ? (
              <div>
                <Label>API base URL</Label>
                <input
                  className="input w-full"
                  value={config.model.apiBaseUrl ?? ""}
                  onChange={(e) =>
                    updateConfig({
                      model: {
                        ...config.model,
                        apiBaseUrl: e.target.value.trim() || null,
                      },
                    })
                  }
                  placeholder="https://…"
                />
              </div>
            ) : null}
          </div>
        </section>

        <details className="card p-6 group">
          <summary className="text-lg font-semibold text-term-text cursor-pointer list-none flex items-center justify-between">
            <span>Advanced</span>
            <span className="text-term-muted text-sm font-normal group-open:rotate-180 transition-transform">
              ▼
            </span>
          </summary>
          <div className="mt-4 space-y-4 pt-2 border-t border-term-border">
            <div>
              <Label>Role label (optional)</Label>
              <input
                className="input w-full"
                value={config.goal.role}
                onChange={(e) =>
                  updateConfig({ goal: { ...config.goal, role: e.target.value } })
                }
                placeholder="e.g. Senior analyst"
              />
            </div>
            <div>
              <Label>Objective (optional)</Label>
              <textarea
                className="input w-full min-h-[72px] resize-y"
                value={config.goal.objective}
                onChange={(e) =>
                  updateConfig({ goal: { ...config.goal, objective: e.target.value } })
                }
                rows={3}
              />
            </div>
            <div>
              <Label>Prepend to context (optional)</Label>
              <textarea
                className="input w-full min-h-[64px] resize-y text-[13px]"
                value={config.prompts.preUserPrompt ?? ""}
                onChange={(e) =>
                  updateConfig({
                    prompts: {
                      ...config.prompts,
                      preUserPrompt: e.target.value.trim() ? e.target.value : null,
                    },
                  })
                }
                rows={2}
              />
            </div>
            <div>
              <Label>Append after instructions (optional)</Label>
              <textarea
                className="input w-full min-h-[64px] resize-y text-[13px]"
                value={config.prompts.postUserPrompt ?? ""}
                onChange={(e) =>
                  updateConfig({
                    prompts: {
                      ...config.prompts,
                      postUserPrompt: e.target.value.trim() ? e.target.value : null,
                    },
                  })
                }
                rows={2}
              />
            </div>
            <div>
              <Label>Output format hint (optional)</Label>
              <input
                className="input w-full"
                value={config.goal.outputFormat}
                onChange={(e) =>
                  updateConfig({ goal: { ...config.goal, outputFormat: e.target.value } })
                }
                placeholder="e.g. Markdown, JSON"
              />
            </div>
            <div>
              <Label>Output template / schema hint (optional)</Label>
              <textarea
                className="input w-full min-h-[80px] resize-y font-mono text-[12px]"
                value={config.prompts.outputTemplate ?? ""}
                onChange={(e) =>
                  updateConfig({
                    prompts: { ...config.prompts, outputTemplate: e.target.value },
                  })
                }
                rows={4}
              />
            </div>
          </div>
        </details>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 mt-10">
        <Link href="/agents" className="btn btn-secondary">
          Cancel
        </Link>
        <button type="button" className="btn btn-primary" disabled={loading} onClick={handleCreate}>
          {loading ? "Creating…" : "Create agent"}
        </button>
      </div>
    </div>
  );
}
