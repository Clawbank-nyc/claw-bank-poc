/**
 * Canonical AgentSpec — JSON schema for agent definition.
 * Used by frontend and backend. No raw secrets; only SecretReference IDs.
 */

import { z } from "zod";

// --- Secret: reference only --------------------------------------------------
export const SecretReferenceSchema = z.object({
  ref: z.string().min(1, "Secret reference ID required"),
  key: z.string().optional(), // Optional key name for env var, e.g. OPENAI_API_KEY
});
export type SecretReference = z.infer<typeof SecretReferenceSchema>;

// --- Model -------------------------------------------------------------------
export const ModelConfigSchema = z.object({
  provider: z.enum(["openai", "anthropic", "openai_compatible", "bedrock", "mock"]),
  modelName: z.string().min(1),
  modelApiKeyRef: SecretReferenceSchema.nullable().optional(), // BYO key; null = use platform key
  temperature: z.number().min(0).max(2).optional(),
  maxOutputTokens: z.number().int().positive().optional(),
  fallbackModelName: z.string().nullable().optional(),
});
export type ModelConfig = z.infer<typeof ModelConfigSchema>;

// --- Tool permissions (narrow wrappers only) ----------------------------------
export const ToolPermissionSchema = z.object({
  toolKey: z.string(), // e.g. sendReportEmail, postSlackMessage
  enabled: z.boolean(),
  secretRefId: z.string().nullable().optional(), // When tool needs org-level credential
  config: z.record(z.unknown()).optional(), // Tool-specific (channel id, etc.)
  requiresApproval: z.boolean().optional(),
});
export type ToolPermission = z.infer<typeof ToolPermissionSchema>;

// --- Integrations (references only) ------------------------------------------
export const EmailIntegrationConfigSchema = z.object({
  enabled: z.boolean(),
  fromAddressRef: z.string().optional(), // SecretReference id for SMTP creds
  defaultTo: z.string().email().optional(),
});
export type EmailIntegrationConfig = z.infer<typeof EmailIntegrationConfigSchema>;

export const SlackIntegrationConfigSchema = z.object({
  enabled: z.boolean(),
  connectionRef: z.string().optional(), // Reference to IntegrationConnection
  defaultChannelId: z.string().optional(),
});
export type SlackIntegrationConfig = z.infer<typeof SlackIntegrationConfigSchema>;

export const VectorStoreConfigSchema = z.object({
  enabled: z.boolean(),
  provider: z.string().optional(), // pinecone | weaviate | qdrant
  connectionRef: z.string().optional(),
  embeddingModel: z.string().optional(),
  chunkSize: z.number().int().positive().optional(),
  topK: z.number().int().positive().optional(),
});
export type VectorStoreConfig = z.infer<typeof VectorStoreConfigSchema>;

export const DatabaseConfigSchema = z.object({
  enabled: z.boolean(),
  connectionRef: z.string().optional(),
  readOnly: z.boolean().optional(),
});
export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

// --- Triggers -----------------------------------------------------------------
export const TriggerRuleSchema = z.object({
  type: z.enum(["manual", "cron", "webhook", "agent", "api"]),
  config: z.record(z.unknown()), // cron: { expression }, webhook: { path }, etc.
  enabled: z.boolean().optional(),
});
export type TriggerRule = z.infer<typeof TriggerRuleSchema>;

// --- Budget and limits -------------------------------------------------------
export const BudgetLimitsSchema = z.object({
  maxSpendPerRunCents: z.number().int().nonnegative().optional(),
  maxSpendPerDayCents: z.number().int().nonnegative().optional(),
  maxSpendPerMonthCents: z.number().int().nonnegative().optional(),
  maxTokensPerRun: z.number().int().positive().optional(),
  maxToolCallsPerRun: z.number().int().nonnegative().optional(),
  maxEmailsPerDay: z.number().int().nonnegative().optional(),
});
export type BudgetLimits = z.infer<typeof BudgetLimitsSchema>;

// --- Approval -----------------------------------------------------------------
export const ApprovalRuleSchema = z.object({
  requiredFor: z.array(z.string()).optional(), // tool keys or "all"
  timeoutSeconds: z.number().int().positive().optional(),
});
export type ApprovalRule = z.infer<typeof ApprovalRuleSchema>;

// --- Output channels ---------------------------------------------------------
export const OutputChannelSchema = z.object({
  type: z.enum(["ui", "email", "webhook"]),
  config: z.record(z.unknown()).optional(), // email: { to }, webhook: { urlRef }
});
export type OutputChannel = z.infer<typeof OutputChannelSchema>;

// --- Retry --------------------------------------------------------------------
export const RetryPolicySchema = z.object({
  maxAttempts: z.number().int().min(1).max(5).optional(),
  backoffMs: z.number().int().positive().optional(),
});
export type RetryPolicy = z.infer<typeof RetryPolicySchema>;

// --- Memory / retrieval ------------------------------------------------------
export const MemoryConfigSchema = z.object({
  mode: z.enum(["none", "short_term", "long_term", "rag"]).optional(),
  maxHistoryTurns: z.number().int().nonnegative().optional(),
  summarizeOldMessages: z.boolean().optional(),
});
export type MemoryConfig = z.infer<typeof MemoryConfigSchema>;

// --- Full AgentSpec ----------------------------------------------------------
export const AgentSpecSchema = z.object({
  version: z.literal("1.0"),
  agentName: z.string().min(1),
  description: z.string().optional(),
  systemInstructions: z.string().optional(),

  // Model
  model: ModelConfigSchema,

  // Tools and integrations — only refs and keys
  toolPermissions: z.array(ToolPermissionSchema).optional(),
  emailIntegration: EmailIntegrationConfigSchema.optional(),
  slackIntegration: SlackIntegrationConfigSchema.optional(),
  webScrapingEnabled: z.boolean().optional(),
  codeExecutionEnabled: z.boolean().optional(),

  // Data
  vectorStore: VectorStoreConfigSchema.optional(),
  database: DatabaseConfigSchema.optional(),

  // Triggers
  triggers: z.array(TriggerRuleSchema).optional(),

  // Governance
  budget: BudgetLimitsSchema.optional(),
  approval: ApprovalRuleSchema.optional(),

  // Output
  outputChannels: z.array(OutputChannelSchema).optional(),

  // Runtime
  retryPolicy: RetryPolicySchema.optional(),
  memory: MemoryConfigSchema.optional(),

  // Retention (control plane)
  logRetentionDays: z.number().int().nonnegative().optional(),
})
.strict(); // Reject unknown keys

export type AgentSpec = z.infer<typeof AgentSpecSchema>;

/** Validate and parse; throws ZodError on failure */
export function validateAgentSpec(data: unknown): AgentSpec {
  return AgentSpecSchema.parse(data);
}

/** Safe parse; returns { success, data?, error? } */
export function parseAgentSpec(data: unknown): z.SafeParseReturnType<unknown, AgentSpec> {
  return AgentSpecSchema.safeParse(data);
}
