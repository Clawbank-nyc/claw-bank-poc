"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { mergeConfig, type AgentConfig } from "@/lib/agent-config";
import {
  DEFAULT_STRUCTURED_PRICING_MODEL,
  buildSuggestedListingPrices,
  normalizeStructuredPricingModel,
  type StructuredPricingModel,
} from "@/lib/pricing";
import { backendFetch } from "@/lib/backend-api";

type Agent = {
  id: string;
  name: string;
  config: string | null;
  listing?: {
    isFree: boolean;
    pricePerRequest: number;
    pricePer1kInput: number;
    pricePer1kOutput: number;
    estimatedBaseCost: number;
    pricingModel: string | null;
  } | null;
  versions: { version: number; name: string }[];
};

export default function PublishPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [isFree, setIsFree] = useState(true);
  const [pricePerRequest, setPricePerRequest] = useState(0);
  const [pricePer1kInput, setPricePer1kInput] = useState(0);
  const [pricePer1kOutput, setPricePer1kOutput] = useState(0);
  const [pricingModel, setPricingModel] = useState<StructuredPricingModel>(
    DEFAULT_STRUCTURED_PRICING_MODEL
  );
  const [updateNotes, setUpdateNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  const parsedConfig = useMemo(() => {
    if (!agent?.config) return null;
    try {
      return mergeConfig(JSON.parse(agent.config) as Partial<AgentConfig>);
    } catch {
      return null;
    }
  }, [agent?.config]);

  const suggestion = useMemo(() => {
    if (!parsedConfig) return null;
    return buildSuggestedListingPrices(parsedConfig, pricingModel);
  }, [parsedConfig, pricingModel]);

  useEffect(() => {
    backendFetch(`/agents/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (!data.error && !data.statusCode) {
          setAgent(data);
          if (data.listing) {
            setIsFree(data.listing.isFree ?? true);
            setPricePerRequest(data.listing.pricePerRequest ?? 0);
            setPricePer1kInput(data.listing.pricePer1kInput ?? 0);
            setPricePer1kOutput(data.listing.pricePer1kOutput ?? 0);
            setPricingModel(
              normalizeStructuredPricingModel(
                data.listing.pricingModel
                  ? JSON.parse(data.listing.pricingModel)
                  : DEFAULT_STRUCTURED_PRICING_MODEL
              )
            );
          }
          // Pre-fill cost of use from agent config
          if (data.config) {
            try {
              const c = JSON.parse(data.config) as { pricing?: { isFree?: boolean; pricePerRequest?: number; pricePer1kInput?: number; pricePer1kOutput?: number } };
              if (c.pricing && !data.listing) {
                setIsFree(c.pricing.isFree ?? true);
                setPricePerRequest(c.pricing.pricePerRequest ?? 0);
                setPricePer1kInput(c.pricing.pricePer1kInput ?? 0);
                setPricePer1kOutput(c.pricing.pricePer1kOutput ?? 0);
              }
            } catch (_) {}
          }
        }
      })
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!isFree && pricingModel.automaticPricing && suggestion) {
      setPricePerRequest(suggestion.suggestedPricePerRequest);
      setPricePer1kInput(suggestion.suggestedPricePer1kInput);
      setPricePer1kOutput(suggestion.suggestedPricePer1kOutput);
    }
  }, [isFree, pricingModel.automaticPricing, suggestion]);

  function updateTimeRule(
    index: number,
    patch: Partial<StructuredPricingModel["timeOfDayRules"][number]>
  ) {
    const next = [...pricingModel.timeOfDayRules];
    next[index] = { ...next[index], ...patch };
    setPricingModel((prev) => ({ ...prev, timeOfDayRules: next }));
  }

  function updateVolumeRule(
    index: number,
    patch: Partial<StructuredPricingModel["volumeRules"][number]>
  ) {
    const next = [...pricingModel.volumeRules];
    next[index] = { ...next[index], ...patch };
    setPricingModel((prev) => ({ ...prev, volumeRules: next }));
  }

  function safePrice(n: number) {
    const x = Number(n);
    return Number.isFinite(x) && x >= 0 ? x : 0;
  }

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!agent) return;
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch("/api/marketplace/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: agent.id,
          updateNotes: updateNotes.trim() || "Initial publish",
          isFree,
          pricePerRequest: isFree ? 0 : safePrice(pricePerRequest),
          pricePer1kInput: isFree ? 0 : safePrice(pricePer1kInput),
          pricePer1kOutput: isFree ? 0 : safePrice(pricePer1kOutput),
          estimatedBaseCost: safePrice(suggestion?.estimatedInternalCostUsd ?? 0),
          pricingModel: isFree ? null : pricingModel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          (typeof data.message === "string" && data.message) ||
          (typeof data.error === "string" && data.error) ||
          (data.error && typeof data.error === "object"
            ? JSON.stringify(data.error)
            : null) ||
          `Publish failed (${res.status})`;
        setPublishError(msg);
        return;
      }
      router.push(`/agents/${id}`);
      router.refresh();
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : "Network error while publishing");
    } finally {
      setPublishing(false);
    }
  }

  if (loading) return <div className="text-slate-400">Loading…</div>;
  if (!agent) return <div className="text-red-400">Agent not found.</div>;

  return (
    <div className="max-w-xl">
      <Link href={`/agents/${id}`} className="text-slate-400 hover:text-white mb-6 inline-block">
        ← Back to agent
      </Link>
      <h1 className="text-3xl font-bold mb-2">Publish to marketplace</h1>
      <p className="text-term-muted mb-8">
        Set a monetization model that covers runtime cost and supports smarter pricing by time and usage volume.
      </p>
      <form onSubmit={handlePublish} className="space-y-6">
        {suggestion && (
          <div className="card space-y-3">
            <h2 className="font-semibold">Estimated runtime cost</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="text-term-muted text-sm">Estimated internal cost to run once</p>
                <p className="text-term-green font-semibold text-lg">
                  ${suggestion.estimatedInternalCostUsd.toFixed(4)}
                </p>
                <p className="text-term-muted text-xs mt-1">
                  In: {suggestion.estimatedInputTokens} tok, Out: {suggestion.estimatedOutputTokens} tok, Tools: ${suggestion.estimatedToolCostUsd.toFixed(4)}
                </p>
              </div>
              <div>
                <p className="text-term-muted text-sm">Estimated customer price for 1 call</p>
                <p className="text-term-cyan font-semibold text-lg">
                  ${suggestion.estimatedCustomerPriceUsd.toFixed(4)}
                </p>
                <p className="text-term-muted text-xs mt-1">
                  Suggested base pricing covers estimated cost with markup.
                </p>
              </div>
            </div>
          </div>
        )}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1">
            Update notes <span className="text-term-red">*</span>
          </label>
          <textarea
            className="input min-h-[80px]"
            placeholder="Describe what's new in this version for marketplace users."
            value={updateNotes}
            onChange={(e) => setUpdateNotes(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isFree}
              onChange={(e) => setIsFree(e.target.checked)}
            />
            <span>Free listing</span>
          </label>
        </div>
        {!isFree && (
          <>
            <div className="card space-y-4">
              <h2 className="font-semibold">Automatic cover-cost pricing</h2>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pricingModel.automaticPricing}
                  onChange={(e) =>
                    setPricingModel((prev) => ({
                      ...prev,
                      automaticPricing: e.target.checked,
                    }))
                  }
                />
                <span>Automatically calculate pricing from estimated runtime cost</span>
              </label>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">
                    Safety markup %
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="input"
                    value={pricingModel.safetyMarkupPercent}
                    onChange={(e) =>
                      setPricingModel((prev) => ({
                        ...prev,
                        safetyMarkupPercent: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">
                    Minimum charge (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={pricingModel.minimumChargeUsd}
                    onChange={(e) =>
                      setPricingModel((prev) => ({
                        ...prev,
                        minimumChargeUsd: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">
                    Estimated input tokens
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={pricingModel.estimatedInputTokens}
                    onChange={(e) =>
                      setPricingModel((prev) => ({
                        ...prev,
                        estimatedInputTokens: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">
                    Estimated output tokens
                  </label>
                  <input
                    type="number"
                    min="1"
                    className="input"
                    value={pricingModel.estimatedOutputTokens}
                    onChange={(e) =>
                      setPricingModel((prev) => ({
                        ...prev,
                        estimatedOutputTokens: Number(e.target.value),
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">
                    Tool/runtime overhead (USD)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    className="input"
                    value={pricingModel.estimatedToolCostUsd}
                    onChange={(e) =>
                      setPricingModel((prev) => ({
                        ...prev,
                        estimatedToolCostUsd: Number(e.target.value),
                      }))
                    }
                  />
                </div>
              </div>
              {suggestion && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setPricePerRequest(suggestion.suggestedPricePerRequest);
                    setPricePer1kInput(suggestion.suggestedPricePer1kInput);
                    setPricePer1kOutput(suggestion.suggestedPricePer1kOutput);
                  }}
                >
                  Apply suggested cover-cost pricing
                </button>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Price per request (USD)
              </label>
              <input
                type="number"
                step="0.001"
                min="0"
                className="input"
                value={pricePerRequest}
                onChange={(e) => setPricePerRequest(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Price per 1k input tokens (USD)
              </label>
              <input
                type="number"
                step="0.0001"
                min="0"
                className="input"
                value={pricePer1kInput}
                onChange={(e) => setPricePer1kInput(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">
                Price per 1k output tokens (USD)
              </label>
              <input
                type="number"
                step="0.0001"
                min="0"
                className="input"
                value={pricePer1kOutput}
                onChange={(e) => setPricePer1kOutput(Number(e.target.value))}
              />
            </div>

            <div className="card space-y-4">
              <h2 className="font-semibold">Structured pricing rules</h2>
              <p className="text-term-muted text-sm">
                Add rules for time of day and call volume. Multipliers are applied on top of the base listing price.
              </p>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3>Time of day pricing</h3>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      setPricingModel((prev) => ({
                        ...prev,
                        timeOfDayRules: [
                          ...prev.timeOfDayRules,
                          { label: "Peak hours", startHour: 8, endHour: 18, multiplier: 1.15 },
                        ],
                      }))
                    }
                  >
                    Add time rule
                  </button>
                </div>
                {pricingModel.timeOfDayRules.map((rule, index) => (
                  <div key={index} className="grid gap-3 md:grid-cols-4">
                    <input
                      className="input"
                      value={rule.label}
                      onChange={(e) => updateTimeRule(index, { label: e.target.value })}
                      placeholder="Peak hours"
                    />
                    <input
                      type="number"
                      min="0"
                      max="23"
                      className="input"
                      value={rule.startHour}
                      onChange={(e) => updateTimeRule(index, { startHour: Number(e.target.value) })}
                      placeholder="Start hour"
                    />
                    <input
                      type="number"
                      min="0"
                      max="23"
                      className="input"
                      value={rule.endHour}
                      onChange={(e) => updateTimeRule(index, { endHour: Number(e.target.value) })}
                      placeholder="End hour"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="0.1"
                        step="0.01"
                        className="input"
                        value={rule.multiplier}
                        onChange={(e) => updateTimeRule(index, { multiplier: Number(e.target.value) })}
                        placeholder="1.15"
                      />
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() =>
                          setPricingModel((prev) => ({
                            ...prev,
                            timeOfDayRules: prev.timeOfDayRules.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3>Volume pricing</h3>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      setPricingModel((prev) => ({
                        ...prev,
                        volumeRules: [
                          ...prev.volumeRules,
                          { label: "Bulk discount", minCalls: 5, maxCalls: 20, multiplier: 0.9 },
                        ],
                      }))
                    }
                  >
                    Add volume rule
                  </button>
                </div>
                {pricingModel.volumeRules.map((rule, index) => (
                  <div key={index} className="grid gap-3 md:grid-cols-5">
                    <input
                      className="input"
                      value={rule.label}
                      onChange={(e) => updateVolumeRule(index, { label: e.target.value })}
                      placeholder="Bulk discount"
                    />
                    <input
                      type="number"
                      min="1"
                      className="input"
                      value={rule.minCalls}
                      onChange={(e) => updateVolumeRule(index, { minCalls: Number(e.target.value) })}
                      placeholder="Min calls"
                    />
                    <input
                      type="number"
                      min="1"
                      className="input"
                      value={rule.maxCalls ?? ""}
                      onChange={(e) =>
                        updateVolumeRule(index, {
                          maxCalls: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      placeholder="Max calls"
                    />
                    <input
                      type="number"
                      min="0.1"
                      step="0.01"
                      className="input"
                      value={rule.multiplier}
                      onChange={(e) => updateVolumeRule(index, { multiplier: Number(e.target.value) })}
                      placeholder="0.90"
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        setPricingModel((prev) => ({
                          ...prev,
                          volumeRules: prev.volumeRules.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
        <p className="text-term-muted text-sm">
          Publishing creates a new immutable version from your current draft. Existing published versions stay unchanged.
        </p>
        {publishError && (
          <div className="rounded-xl border border-term-red/40 bg-term-red/10 px-4 py-3 text-sm text-term-red">
            {publishError}
          </div>
        )}
        <button type="submit" className="btn btn-primary" disabled={publishing}>
          {publishing ? "Publishing…" : "Publish"}
        </button>
      </form>
    </div>
  );
}
