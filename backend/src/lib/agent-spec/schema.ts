/**
 * Canonical AgentSpec — JSON schema for agent definition (backend copy for self-contained build).
 * Source of truth: ../../../lib/agent-spec/schema.ts
 */

import { z } from "zod";

export const SecretReferenceSchema = z.object({
  ref: z.string().min(1),
  key: z.string().optional(),
});
export type SecretReference = z.infer<typeof SecretReferenceSchema>;

export const ModelConfigSchema = z.object({
  provider: z.enum(["openai", "anthropic", "openai_compatible", "bedrock", "mock"]),
  modelName: z.string().min(1),
  modelApiKeyRef: SecretReferenceSchema.nullable().optional(),
  temperature: z.number().min(0).max(2).optional(),
  maxOutputTokens: z.number().int().positive().optional(),
  fallbackModelName: z.string().nullable().optional(),
});
export type ModelConfig = z.infer<typeof ModelConfigSchema>;

export const ToolPermissionSchema = z.object({
  toolKey: z.string(),
  enabled: z.boolean(),
  secretRefId: z.string().nullable().optional(),
  config: z.record(z.unknown()).optional(),
  requiresApproval: z.boolean().optional(),
});
export type ToolPermission = z.infer<typeof ToolPermissionSchema>;

export const EmailIntegrationConfigSchema = z.object({
  enabled: z.boolean(),
  fromAddressRef: z.string().optional(),
  defaultTo: z.string().email().optional(),
});
export const SlackIntegrationConfigSchema = z.object({
  enabled: z.boolean(),
  connectionRef: z.string().optional(),
  defaultChannelId: z.string().optional(),
});
export const VectorStoreConfigSchema = z.object({
  enabled: z.boolean(),
  provider: z.string().optional(),
  connectionRef: z.string().optional(),
  embeddingModel: z.string().optional(),
  chunkSize: z.number().int().positive().optional(),
  topK: z.number().int().positive().optional(),
});
export const DatabaseConfigSchema = z.object({
  enabled: z.boolean(),
  connectionRef: z.string().optional(),
  readOnly: z.boolean().optional(),
});
export const TriggerRuleSchema = z.object({
  type: z.enum(["manual", "cron", "webhook", "agent", "api"]),
  config: z.record(z.unknown()),
  enabled: z.boolean().optional(),
});
export const BudgetLimitsSchema = z.object({
  maxSpendPerRunCents: z.number().int().nonnegative().optional(),
  maxSpendPerDayCents: z.number().int().nonnegative().optional(),
  maxSpendPerMonthCents: z.number().int().nonnegative().optional(),
  maxTokensPerRun: z.number().int().positive().optional(),
  maxToolCallsPerRun: z.number().int().nonnegative().optional(),
  maxEmailsPerDay: z.number().int().nonnegative().optional(),
});
export const ApprovalRuleSchema = z.object({
  requiredFor: z.array(z.string()).optional(),
  timeoutSeconds: z.number().int().positive().optional(),
});
export const OutputChannelSchema = z.object({
  type: z.enum(["ui", "email", "webhook"]),
  config: z.record(z.unknown()).optional(),
});
export const RetryPolicySchema = z.object({
  maxAttempts: z.number().int().min(1).max(5).optional(),
  backoffMs: z.number().int().positive().optional(),
});
export const MemoryConfigSchema = z.object({
  mode: z.enum(["none", "short_term", "long_term", "rag"]).optional(),
  maxHistoryTurns: z.number().int().nonnegative().optional(),
  summarizeOldMessages: z.boolean().optional(),
});

export const AgentSpecSchema = z
  .object({
    version: z.literal("1.0"),
    agentName: z.string().min(1),
    description: z.string().optional(),
    systemInstructions: z.string().optional(),
    model: ModelConfigSchema,
    toolPermissions: z.array(ToolPermissionSchema).optional(),
    emailIntegration: EmailIntegrationConfigSchema.optional(),
    slackIntegration: SlackIntegrationConfigSchema.optional(),
    webScrapingEnabled: z.boolean().optional(),
    codeExecutionEnabled: z.boolean().optional(),
    vectorStore: VectorStoreConfigSchema.optional(),
    database: DatabaseConfigSchema.optional(),
    triggers: z.array(TriggerRuleSchema).optional(),
    budget: BudgetLimitsSchema.optional(),
    approval: ApprovalRuleSchema.optional(),
    outputChannels: z.array(OutputChannelSchema).optional(),
    retryPolicy: RetryPolicySchema.optional(),
    memory: MemoryConfigSchema.optional(),
    logRetentionDays: z.number().int().nonnegative().optional(),
  })
  .strict();

export type AgentSpec = z.infer<typeof AgentSpecSchema>;

export function validateAgentSpec(data: unknown): AgentSpec {
  return AgentSpecSchema.parse(data);
}

export function parseAgentSpec(data: unknown): z.SafeParseReturnType<unknown, AgentSpec> {
  return AgentSpecSchema.safeParse(data);
}
