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

function defaultApiKeyEnvVar(provider: AgentConfig["model"]["provider"]): string | null {
  if (provider === "openai") return "OPENAI_API_KEY";
  if (provider === "anthropic") return "ANTHROPIC_API_KEY";
  return null;
}

function resolveApiKey(config: AgentConfig): string | undefined {
  const envVar =
    config.model.apiKeyEnvVar ?? defaultApiKeyEnvVar(config.model.provider);
  return envVar ? process.env[envVar] : undefined;
}

function buildAnthropicSystem(systemPrompt: string) {
  return [
    {
      type: "text",
      text: systemPrompt,
      // Cache the stable instruction prefix; the per-run user prompt stays outside it.
      cache_control: { type: "ephemeral" },
    },
  ];
}

function readAnthropicText(value: unknown): string {
  const data =
    value && typeof value === "object"
      ? (value as { content?: { type?: string; text?: string }[] })
      : {};
  return (data.content ?? [])
    .filter((block) => block.type === "text" && typeof block.text === "string")
    .map((block) => block.text)
    .join("");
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
): Promise<string> {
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
    const apiKey = resolveApiKey(config);
    if (model.provider === "mock" || !apiKey) {
      return `[Agent] Response to: "${prompt.slice(0, 100)}..." (provider: ${model.provider}, model: ${model.modelId})`;
    }

    const baseUrl =
      model.apiBaseUrl ||
      (model.provider === "openai" ? "https://api.openai.com/v1" : null) ||
      (model.provider === "anthropic" ? "https://api.anthropic.com" : null);
    if (!baseUrl) {
      return `[Agent] Mock (no endpoint for ${model.provider}): "${prompt.slice(0, 80)}..."`;
    }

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
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const content = data.choices?.[0]?.message?.content ?? "";
      return content;
    }

    if (model.provider === "anthropic") {
      const res = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/messages`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          ...model.customHeaders,
        },
        body: JSON.stringify({
          model: model.modelId,
          max_tokens: model.maxOutputTokens,
          temperature: model.temperature,
          system: buildAnthropicSystem(systemPrompt),
          messages: [{ role: "user", content: prompt }],
        }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`LLM ${res.status}: ${text.slice(0, 200)}`);
      }
      return readAnthropicText(await res.json());
    }

    return `[Agent] Unsupported provider ${model.provider} (configured). Mock: "${prompt.slice(0, 80)}..."`;
  } catch (err) {
    if (prompts.useFallbackOnError && prompts.fallbackPrompts?.length) {
      const fb = prompts.fallbackPrompts[0];
      return `[Fallback: ${fb.label}] ${prompt.slice(0, 80)}...`;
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
): Promise<{ response: string; inputTokens: number; outputTokens: number; cost: number }> {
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

  for (const step of workflow.steps) {
    if (step.type === "llm") {
      const prompt = (step.prompt || "{{input}}").replace("{{input}}", context);
      output = await callLlm(config, prompt, agent.name);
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

  const inputTokens = estimateTokens(input.message);
  const outputTokens = estimateTokens(output);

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
      requestCount: 1,
      cost,
    },
  });

  return {
    response: output,
    inputTokens,
    outputTokens,
    cost,
  };
}
