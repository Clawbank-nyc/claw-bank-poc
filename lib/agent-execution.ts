import { prisma } from "./db";
import { computeUsageCost } from "./pricing";
import { mergeConfig, type AgentConfig } from "./agent-config";
import { resolveCollaboratorAgentId } from "./collaboration-resolver";
import { invokeExternalAgent, resolveExternalAgent } from "./external-agent";

export type WorkflowStep = {
  type: "llm" | "call_agent" | "output";
  prompt?: string;
  agentId?: string;
  field?: string;
};

export type Workflow = {
  steps: WorkflowStep[];
};

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export type LlmUsage = {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
};

type LlmCallResult = {
  content: string;
  usage?: LlmUsage;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : null;
}

function readTokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : undefined;
}

function hasUsageValue(usage: LlmUsage): boolean {
  return Object.values(usage).some((value) => value !== undefined);
}

export function mapOpenAiCompatibleUsage(value: unknown): LlmUsage | undefined {
  const usage = asRecord(value);
  if (!usage) return undefined;

  const promptDetails = asRecord(usage.prompt_tokens_details);
  const inputDetails = asRecord(usage.input_tokens_details);

  const mapped: LlmUsage = {
    inputTokens:
      readTokenCount(usage.prompt_tokens) ?? readTokenCount(usage.input_tokens),
    outputTokens:
      readTokenCount(usage.completion_tokens) ??
      readTokenCount(usage.output_tokens),
    totalTokens: readTokenCount(usage.total_tokens),
    cacheReadTokens:
      readTokenCount(promptDetails?.cached_tokens) ??
      readTokenCount(inputDetails?.cached_tokens) ??
      readTokenCount(usage.prompt_cache_hit_tokens) ??
      readTokenCount(usage.cache_read_input_tokens),
    cacheWriteTokens:
      readTokenCount(promptDetails?.cache_creation_input_tokens) ??
      readTokenCount(inputDetails?.cache_creation_input_tokens) ??
      readTokenCount(usage.cache_creation_input_tokens),
  };

  return hasUsageValue(mapped) ? mapped : undefined;
}

function getConfig(versionRow: { config?: string | null }): AgentConfig {
  if (!versionRow?.config) return mergeConfig(null);
  try {
    return mergeConfig(JSON.parse(versionRow.config) as Partial<AgentConfig>);
  } catch {
    return mergeConfig(null);
  }
}

/** Call LLM based on config (provider, endpoint, fallbacks). Mock if no API key. */
async function callLlm(
  config: AgentConfig,
  prompt: string,
  _agentName: string
): Promise<LlmCallResult> {
  const { model, execution, prompts } = config;
  const timeoutMs = execution.timeoutMs ?? 60_000;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    // Use system prompt from config (multi-prompt)
    const systemPrompt =
      (prompts.preUserPrompt ? prompts.preUserPrompt + "\n\n" : "") +
      prompts.systemPrompt +
      (prompts.postUserPrompt ? "\n\n" + prompts.postUserPrompt : "");

    // MVP: mock by default; extend with fetch to OpenAI/Anthropic/BYO when apiKeyEnvVar set
    if (model.provider === "mock" || !process.env[model.apiKeyEnvVar ?? ""]) {
      return {
        content: `[Agent] Response to: "${prompt.slice(0, 100)}..." (provider: ${model.provider}, model: ${model.modelId})`,
      };
    }

    const baseUrl =
      model.apiBaseUrl ||
      (model.provider === "openai" ? "https://api.openai.com/v1" : null) ||
      (model.provider === "anthropic" ? "https://api.anthropic.com" : null);
    if (!baseUrl) {
      return {
        content: `[Agent] Mock (no endpoint for ${model.provider}): "${prompt.slice(0, 80)}..."`,
      };
    }

    const apiKey = model.apiKeyEnvVar ? process.env[model.apiKeyEnvVar] : null;
    if (model.provider === "openai" || model.provider === "openai_compatible") {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: apiKey ? `Bearer ${apiKey}` : "",
          ...model.customHeaders,
        },
        body: JSON.stringify({
          model: model.modelId,
          max_tokens: model.maxOutputTokens,
          temperature: model.temperature,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`LLM ${res.status}: ${text.slice(0, 200)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
        usage?: unknown;
      };
      const content = data.choices?.[0]?.message?.content ?? "";
      return {
        content,
        usage: mapOpenAiCompatibleUsage(data.usage),
      };
    }

    return {
      content: `[Agent] Unsupported provider ${model.provider} (configured). Mock: "${prompt.slice(0, 80)}..."`,
    };
  } catch (err) {
    if (prompts.useFallbackOnError && prompts.fallbackPrompts?.length) {
      const fb = prompts.fallbackPrompts[0];
      return { content: `[Fallback: ${fb.label}] ${prompt.slice(0, 80)}...` };
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function executeAgent(
  agentId: string,
  version: number,
  input: { message: string; [k: string]: unknown },
  consumer: { id: string; type: "user" | "agent" },
  options?: { sessionId?: string }
): Promise<{
  response: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  cost: number;
}> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { listing: true },
  });
  if (!agent) throw new Error("Agent not found");

  const ver =
    version ||
    (await prisma.agentVersion.findFirst({
      where: { agentId },
      orderBy: { version: "desc" },
    }))?.version;
  if (!ver) throw new Error("No version found");

  const versionRow = await prisma.agentVersion.findUnique({
    where: { agentId_version: { agentId, version: ver } },
  });
  if (!versionRow) throw new Error("Version not found");

  const rawConfig = (versionRow as { config?: string | null }).config ?? null;
  const config = getConfig({ config: rawConfig });
  let workflow: Workflow;
  try {
    const raw = (versionRow as { workflow?: string }).workflow;
    workflow = typeof raw === "string" && raw.trim() ? (JSON.parse(raw) as Workflow) : { steps: [{ type: "llm", prompt: "{{input}}" }, { type: "output", field: "response" }] };
  } catch {
    workflow = { steps: [{ type: "llm", prompt: "{{input}}" }, { type: "output", field: "response" }] };
  }
  if (!workflow.steps?.length) workflow = { steps: [{ type: "llm", prompt: "{{input}}" }, { type: "output", field: "response" }] };
  let context = input.message;
  let output = "";
  let providerReportedUsage = false;
  let reportedInputTokens = 0;
  let reportedOutputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;

  for (const step of workflow.steps) {
    if (step.type === "llm") {
      const prompt = (step.prompt || "{{input}}").replace("{{input}}", context);
      const result = await callLlm(config, prompt, agent.name);
      output = result.content;
      if (result.usage) {
        providerReportedUsage = true;
        reportedInputTokens += result.usage.inputTokens ?? estimateTokens(prompt);
        reportedOutputTokens += result.usage.outputTokens ?? estimateTokens(output);
        cacheReadTokens += result.usage.cacheReadTokens ?? 0;
        cacheWriteTokens += result.usage.cacheWriteTokens ?? 0;
      }
      context = output;
    } else if (step.type === "call_agent") {
      let targetAgentId = step.agentId;
      if (
        (targetAgentId === "marketplace" || targetAgentId === "" || !targetAgentId) &&
        config.collaboration.enabled
      ) {
        const resolved = await resolveCollaboratorAgentId(
          agentId,
          config.collaboration,
          step.agentId,
          { taskHint: context.slice(0, 500) }
        );
        targetAgentId = resolved ?? targetAgentId ?? "";
      }
      const externalTarget = resolveExternalAgent(config.collaboration, targetAgentId);
      if (externalTarget) {
        const externalRun = await invokeExternalAgent(externalTarget, {
          message: context,
          callerAgentId: agentId,
        });
        output = externalRun.response;
        context = externalRun.response;
        continue;
      }
      if (targetAgentId) {
        const sub = await executeAgent(
          targetAgentId,
          0,
          { message: context },
          { id: agentId, type: "agent" }
        );
        output = sub.response;
        context = sub.response;
      }
    } else if (step.type === "output" && step.field) {
      break;
    }
  }

  const inputTokens = providerReportedUsage
    ? reportedInputTokens
    : estimateTokens(input.message);
  const outputTokens = providerReportedUsage
    ? reportedOutputTokens
    : estimateTokens(output);

  const listing = agent.listing;
  let cost = 0;
  if (listing) {
    cost = computeUsageCost(listing, 1, inputTokens, outputTokens);
  }

  await prisma.usageLog.create({
    data: {
      consumerId: consumer.id,
      consumerType: consumer.type,
      agentId,
      version: ver,
      sessionId: options?.sessionId ?? null,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      requestCount: 1,
      cost,
    },
  });

  return {
    response: output,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    cost,
  };
}
