"use client";

import type { ModelEndpointConfig } from "@/lib/agent-config";
import { LLM_PROVIDER_OPTIONS } from "@/lib/agent-config";

export function StepModel({
  model,
  onChange,
}: {
  model: ModelEndpointConfig;
  onChange: (m: Partial<ModelEndpointConfig>) => void;
}) {
  const isByo = model.provider === "openai_compatible" || model.provider === "runpod" || model.provider === "ollama";
  const isRunPod = model.provider === "runpod";

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Provider</label>
        <select
          className="input"
          value={model.provider}
          onChange={(e) => onChange({ provider: e.target.value as ModelEndpointConfig["provider"] })}
        >
          {LLM_PROVIDER_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Model ID</label>
        <input
          className="input"
          value={model.modelId}
          onChange={(e) => onChange({ modelId: e.target.value })}
          placeholder="e.g. gpt-4, claude-3-opus, llama-3-70b"
        />
      </div>
      {(isByo || isRunPod) && (
        <>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">API base URL</label>
            <input
              className="input font-mono text-sm"
              value={model.apiBaseUrl ?? ""}
              onChange={(e) => onChange({ apiBaseUrl: e.target.value || null })}
              placeholder="https://api.openai.com/v1 or RunPod endpoint"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">API key env var</label>
            <input
              className="input font-mono text-sm"
              value={model.apiKeyEnvVar ?? ""}
              onChange={(e) => onChange({ apiKeyEnvVar: e.target.value || null })}
              placeholder="OPENAI_API_KEY or RUNPOD_API_KEY"
            />
            <p className="text-xs text-slate-500 mt-1">Server reads the key from this env var.</p>
          </div>
        </>
      )}
      {isRunPod && (
        <>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">RunPod endpoint ID</label>
            <input
              className="input font-mono text-sm"
              value={model.runpodEndpointId ?? ""}
              onChange={(e) => onChange({ runpodEndpointId: e.target.value || null })}
              placeholder="Pod or endpoint ID for pay-per-use GPU"
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={model.payPerUseGpu}
              onChange={(e) => onChange({ payPerUseGpu: e.target.checked })}
            />
            <span className="text-sm">Pay-per-use GPU (RunPod / external)</span>
          </label>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Max output tokens</label>
          <input
            type="number"
            min={1}
            max={128000}
            className="input"
            value={model.maxOutputTokens}
            onChange={(e) => onChange({ maxOutputTokens: parseInt(e.target.value, 10) || 4096 })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">Temperature (0–2)</label>
          <input
            type="number"
            min={0}
            max={2}
            step={0.1}
            className="input"
            value={model.temperature}
            onChange={(e) => onChange({ temperature: parseFloat(e.target.value) || 0.7 })}
          />
        </div>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Fallback model IDs (comma-separated)</label>
        <input
          className="input font-mono text-sm"
          value={model.fallbackModelIds?.join(", ") ?? ""}
          onChange={(e) =>
            onChange({
              fallbackModelIds: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="gpt-3.5-turbo, claude-instant"
        />
        <p className="text-xs text-slate-500 mt-1">Used on failure or during low-energy mode.</p>
      </div>
    </div>
  );
}
