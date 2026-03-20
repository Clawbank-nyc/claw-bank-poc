/**
 * Example run orchestrator — lifecycle: load spec, resolve secrets, invoke runtime,
 * persist result, meter & bill, deliver output.
 * In production this runs inside a NestJS worker or queue consumer.
 *
 * IMPORTANT: Resolved secrets exist only in memory and are never logged or stored.
 */

import type { AgentSpec } from "@/lib/agent-spec";
import type { RuntimeAdapter } from "@/lib/adapters/runtime-adapter.interface";
import type { SecretProvider } from "@/lib/secrets/secret-provider.interface";

export interface RunOrchestratorConfig {
  runtimeAdapter: RuntimeAdapter;
  secretProvider: SecretProvider;
  /** Resolve secret ref (e.g. from DB) to providerId for the org */
  getSecretProviderId: (organizationId: string, secretRefId: string) => Promise<string | null>;
  /** Persist run update (status, result, error) */
  persistRunUpdate: (runId: string, update: {
    status: string;
    resultSummary?: string;
    errorMessage?: string;
    completedAt?: Date;
    usage?: { inputTokens?: number; outputTokens?: number; toolCalls?: number };
  }) => Promise<void>;
  /** Record billing event */
  recordBillingEvent: (event: {
    organizationId: string;
    agentRunId: string;
    eventType: string;
    quantity: number;
    unit: string;
    unitPriceCents: number;
    totalCents: number;
  }) => Promise<void>;
  /** Deliver output to UI/email/webhook */
  deliverOutput?: (runId: string, output: { type: string; payload: unknown }) => Promise<void>;
}

/** Collect all secret refs from spec and resolve them. Caller must clear resolvedSecrets after use. */
export async function resolveSecretsForSpec(
  spec: AgentSpec,
  organizationId: string,
  secretProvider: SecretProvider,
  getSecretProviderId: (organizationId: string, secretRefId: string) => Promise<string | null>
): Promise<Record<string, string>> {
  const resolved: Record<string, string> = {};

  const refs: { ref: string; envKey?: string }[] = [];
  if (spec.model.modelApiKeyRef?.ref) {
    refs.push({ ref: spec.model.modelApiKeyRef.ref, envKey: spec.model.modelApiKeyRef.key ?? "MODEL_API_KEY" });
  }
  for (const tool of spec.toolPermissions ?? []) {
    if (tool.secretRefId) refs.push({ ref: tool.secretRefId, envKey: `TOOL_${tool.toolKey}` });
  }

  for (const { ref, envKey } of refs) {
    const providerId = await getSecretProviderId(organizationId, ref);
    if (!providerId) continue;
    const secret = await secretProvider.get(organizationId, providerId);
    if (secret?.value) resolved[envKey ?? ref] = secret.value;
  }

  return resolved;
}

/**
 * Execute one run: resolve secrets, invoke adapter, persist, bill, deliver.
 * Do NOT log resolvedSecrets.
 */
export async function executeRun(
  config: RunOrchestratorConfig,
  params: {
    runId: string;
    organizationId: string;
    agentId: string;
    agentVersionId: string;
    spec: AgentSpec;
    triggerType: string;
    correlationId: string;
    input: { message: string; metadata?: Record<string, unknown> };
  }
): Promise<void> {
  const { persistRunUpdate, recordBillingEvent, deliverOutput } = config;

  try {
    await persistRunUpdate(params.runId, { status: "running" });

    const resolvedSecrets = await resolveSecretsForSpec(
      params.spec,
      params.organizationId,
      config.secretProvider,
      config.getSecretProviderId
    );

    const result = await config.runtimeAdapter.invoke(
      {
        ...params,
        resolvedSecrets,
        spec: params.spec,
      },
      async (event) => {
        // Stream events to DB or log (no secrets in event)
        if (event.type === "completed" && event.usage) {
          await recordBillingEvent({
            organizationId: params.organizationId,
            agentRunId: params.runId,
            eventType: "runtime_usage",
            quantity: (event.usage.inputTokens ?? 0) + (event.usage.outputTokens ?? 0),
            unit: "token",
            unitPriceCents: 0, // Or from pricing table
            totalCents: 0,
          });
        }
      }
    );

    // Clear secrets from memory as soon as possible
    Object.keys(resolvedSecrets).forEach((k) => delete resolvedSecrets[k]);

    await persistRunUpdate(params.runId, {
      status: "completed",
      resultSummary: result.resultSummary,
      completedAt: new Date(),
      usage: result.usage,
    });

    await recordBillingEvent({
      organizationId: params.organizationId,
      agentRunId: params.runId,
      eventType: "run_platform_fee",
      quantity: 1,
      unit: "run",
      unitPriceCents: 1, // Example: 1 cent per run
      totalCents: 1,
    });

    if (deliverOutput && result.resultSummary) {
      await deliverOutput(params.runId, { type: "ui", payload: { summary: result.resultSummary } });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await persistRunUpdate(params.runId, {
      status: "failed",
      errorMessage: message,
      completedAt: new Date(),
    });
    throw err;
  }
}
