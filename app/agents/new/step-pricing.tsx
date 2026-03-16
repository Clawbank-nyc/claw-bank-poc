"use client";

import type { PricingConfig } from "@/lib/agent-config";

export function StepPricing({
  pricing,
  onChange,
}: {
  pricing: PricingConfig;
  onChange: (p: Partial<PricingConfig>) => void;
}) {
  return (
    <div className="space-y-6">
      <p className="text-slate-400 text-sm">
        Set the <strong>cost of use</strong> for this agent. When you publish to the marketplace,
        these values pre-fill the listing. Consumers pay per request and per context (tokens).
      </p>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={pricing.isFree}
          onChange={(e) => onChange({ isFree: e.target.checked })}
        />
        <span className="font-medium">Free to use</span>
      </label>
      {!pricing.isFree && (
        <>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Price per request (USD)
            </label>
            <input
              type="number"
              step="0.001"
              min={0}
              className="input max-w-[180px]"
              value={pricing.pricePerRequest}
              onChange={(e) => onChange({ pricePerRequest: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Price per 1k input tokens (USD)
            </label>
            <input
              type="number"
              step="0.0001"
              min={0}
              className="input max-w-[180px]"
              value={pricing.pricePer1kInput}
              onChange={(e) => onChange({ pricePer1kInput: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">
              Price per 1k output tokens (USD)
            </label>
            <input
              type="number"
              step="0.0001"
              min={0}
              className="input max-w-[180px]"
              value={pricing.pricePer1kOutput}
              onChange={(e) => onChange({ pricePer1kOutput: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </>
      )}
    </div>
  );
}
