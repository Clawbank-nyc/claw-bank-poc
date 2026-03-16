import type { MarketplaceListing } from "@prisma/client";
import type { AgentConfig } from "./agent-config";

export type TimeOfDayRule = {
  label: string;
  startHour: number;
  endHour: number;
  multiplier: number;
};

export type VolumeRule = {
  label: string;
  minCalls: number;
  maxCalls: number | null;
  multiplier: number;
};

export type StructuredPricingModel = {
  automaticPricing: boolean;
  estimatedInputTokens: number;
  estimatedOutputTokens: number;
  estimatedToolCostUsd: number;
  safetyMarkupPercent: number;
  minimumChargeUsd: number;
  timeOfDayRules: TimeOfDayRule[];
  volumeRules: VolumeRule[];
};

export const DEFAULT_STRUCTURED_PRICING_MODEL: StructuredPricingModel = {
  automaticPricing: true,
  estimatedInputTokens: 4000,
  estimatedOutputTokens: 1500,
  estimatedToolCostUsd: 0.02,
  safetyMarkupPercent: 35,
  minimumChargeUsd: 0.05,
  timeOfDayRules: [],
  volumeRules: [],
};

function roundMoney(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function normalizeStructuredPricingModel(
  input: Partial<StructuredPricingModel> | null | undefined
): StructuredPricingModel {
  return {
    automaticPricing:
      input?.automaticPricing ?? DEFAULT_STRUCTURED_PRICING_MODEL.automaticPricing,
    estimatedInputTokens:
      input?.estimatedInputTokens ??
      DEFAULT_STRUCTURED_PRICING_MODEL.estimatedInputTokens,
    estimatedOutputTokens:
      input?.estimatedOutputTokens ??
      DEFAULT_STRUCTURED_PRICING_MODEL.estimatedOutputTokens,
    estimatedToolCostUsd:
      input?.estimatedToolCostUsd ??
      DEFAULT_STRUCTURED_PRICING_MODEL.estimatedToolCostUsd,
    safetyMarkupPercent:
      input?.safetyMarkupPercent ??
      DEFAULT_STRUCTURED_PRICING_MODEL.safetyMarkupPercent,
    minimumChargeUsd:
      input?.minimumChargeUsd ??
      DEFAULT_STRUCTURED_PRICING_MODEL.minimumChargeUsd,
    timeOfDayRules: Array.isArray(input?.timeOfDayRules)
      ? input.timeOfDayRules
      : [],
    volumeRules: Array.isArray(input?.volumeRules) ? input.volumeRules : [],
  };
}

export function parsePricingModelJson(
  pricingModelJson: string | null | undefined
): StructuredPricingModel {
  if (!pricingModelJson) return DEFAULT_STRUCTURED_PRICING_MODEL;
  try {
    return normalizeStructuredPricingModel(
      JSON.parse(pricingModelJson) as Partial<StructuredPricingModel>
    );
  } catch {
    return DEFAULT_STRUCTURED_PRICING_MODEL;
  }
}

function getModelCostBaseline(config: AgentConfig) {
  const provider = config.model.provider;
  const tier = config.costControl.preferredModelTier;

  const base =
    provider === "anthropic"
      ? { input: 0.003, output: 0.015 }
      : provider === "openai"
        ? { input: 0.005, output: 0.015 }
        : provider === "runpod"
          ? { input: 0.0025, output: 0.005 }
          : provider === "ollama"
            ? { input: 0.001, output: 0.002 }
            : provider === "openai_compatible"
              ? { input: 0.0025, output: 0.0075 }
              : { input: 0.0005, output: 0.001 };

  const tierMultiplier =
    tier === "cheap" ? 0.7 : tier === "premium" ? 1.7 : 1;

  return {
    input: base.input * tierMultiplier,
    output: base.output * tierMultiplier,
  };
}

export function estimateInternalRunCost(
  config: AgentConfig,
  pricingModel?: Partial<StructuredPricingModel> | null
) {
  const normalized = normalizeStructuredPricingModel(pricingModel);
  const toolsCount = config.tools.enabledTypes.length;
  const childAgents = config.collaboration.childAgentIds.length;
  const retrievalBoost = config.knowledge.vectorStoreEnabled
    ? config.knowledge.retrievalTopK * 220
    : 0;
  const estimatedInputTokens = Math.max(
    normalized.estimatedInputTokens,
    Math.min(
      config.memory.maxContextTokens,
      1200 +
        config.planning.maxSteps * 260 +
        toolsCount * 300 +
        childAgents * 450 +
        retrievalBoost
    )
  );
  const estimatedOutputTokens = Math.max(
    normalized.estimatedOutputTokens,
    Math.min(
      config.model.maxOutputTokens,
      500 +
        config.planning.maxSteps * 160 +
        (config.planning.selfCritiqueEnabled ? 350 : 0) +
        (config.reliability.validationMode !== "none" ? 250 : 0)
    )
  );

  const toolCostHeuristic =
    normalized.estimatedToolCostUsd +
    toolsCount * 0.006 +
    (config.tools.browserMode === "interactive" ? 0.03 : 0) +
    (config.tools.codeExecutionMode === "sandboxed" ? 0.02 : 0) +
    (config.tools.databaseAccess === "write" ? 0.015 : 0) +
    childAgents * 0.01;

  const baseline = getModelCostBaseline(config);
  const modelInputCostUsd = (estimatedInputTokens / 1000) * baseline.input;
  const modelOutputCostUsd = (estimatedOutputTokens / 1000) * baseline.output;
  const estimatedInternalCostUsd =
    modelInputCostUsd + modelOutputCostUsd + toolCostHeuristic;

  return {
    estimatedInputTokens,
    estimatedOutputTokens,
    estimatedToolCostUsd: roundMoney(toolCostHeuristic),
    modelInputCostUsd: roundMoney(modelInputCostUsd),
    modelOutputCostUsd: roundMoney(modelOutputCostUsd),
    estimatedInternalCostUsd: roundMoney(estimatedInternalCostUsd),
  };
}

export function buildSuggestedListingPrices(
  config: AgentConfig,
  pricingModel?: Partial<StructuredPricingModel> | null
) {
  const normalized = normalizeStructuredPricingModel(pricingModel);
  const estimate = estimateInternalRunCost(config, normalized);
  const markupFactor = 1 + normalized.safetyMarkupPercent / 100;
  const baseline = getModelCostBaseline(config);

  const suggestedPricePer1kInput = roundMoney(baseline.input * markupFactor);
  const suggestedPricePer1kOutput = roundMoney(baseline.output * markupFactor);
  const suggestedPricePerRequest = roundMoney(
    Math.max(
      normalized.minimumChargeUsd,
      estimate.estimatedToolCostUsd * markupFactor
    )
  );

  const estimatedCustomerPriceUsd = computeUsagePriceFromValues(
    {
      isFree: false,
      pricePerRequest: suggestedPricePerRequest,
      pricePer1kInput: suggestedPricePer1kInput,
      pricePer1kOutput: suggestedPricePer1kOutput,
    },
    normalized,
    1,
    estimate.estimatedInputTokens,
    estimate.estimatedOutputTokens
  );

  return {
    ...estimate,
    suggestedPricePerRequest,
    suggestedPricePer1kInput,
    suggestedPricePer1kOutput,
    estimatedCustomerPriceUsd: roundMoney(estimatedCustomerPriceUsd),
    pricingModel: normalized,
  };
}

function getTimeMultiplier(model: StructuredPricingModel, at: Date) {
  const hour = at.getHours();
  const matchingRule = model.timeOfDayRules.find((rule) => {
    if (rule.startHour <= rule.endHour) {
      return hour >= rule.startHour && hour < rule.endHour;
    }
    return hour >= rule.startHour || hour < rule.endHour;
  });
  return matchingRule?.multiplier ?? 1;
}

function getVolumeMultiplier(
  model: StructuredPricingModel,
  requestCount: number
) {
  const matchingRules = model.volumeRules
    .filter((rule) => {
      const maxOk = rule.maxCalls == null || requestCount <= rule.maxCalls;
      return requestCount >= rule.minCalls && maxOk;
    })
    .sort((a, b) => b.minCalls - a.minCalls);
  return matchingRules[0]?.multiplier ?? 1;
}

function computeUsagePriceFromValues(
  pricing: {
    isFree: boolean;
    pricePerRequest: number;
    pricePer1kInput: number;
    pricePer1kOutput: number;
  },
  pricingModel: StructuredPricingModel,
  requestCount: number,
  inputTokens: number,
  outputTokens: number,
  at: Date = new Date()
) {
  if (pricing.isFree) return 0;
  const perRequest = pricing.pricePerRequest * requestCount;
  const inputCost = (inputTokens / 1000) * pricing.pricePer1kInput;
  const outputCost = (outputTokens / 1000) * pricing.pricePer1kOutput;
  const base = perRequest + inputCost + outputCost;
  const timeMultiplier = getTimeMultiplier(pricingModel, at);
  const volumeMultiplier = getVolumeMultiplier(pricingModel, requestCount);
  return roundMoney(base * timeMultiplier * volumeMultiplier);
}

export function computeUsageCost(
  listing: MarketplaceListing & { pricingModel?: string | null },
  requestCount: number,
  inputTokens: number,
  outputTokens: number,
  at: Date = new Date()
): number {
  return computeUsagePriceFromValues(
    {
      isFree: listing.isFree,
      pricePerRequest: listing.pricePerRequest,
      pricePer1kInput: listing.pricePer1kInput,
      pricePer1kOutput: listing.pricePer1kOutput,
    },
    parsePricingModelJson(listing.pricingModel),
    requestCount,
    inputTokens,
    outputTokens,
    at
  );
}
