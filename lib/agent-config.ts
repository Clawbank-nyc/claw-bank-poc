/**
 * Full agent configuration schema — production-ready.
 * Covers: wallets, budget, prompts, model/BYO/GPU, energy, memory, execution, security.
 */

export type LLMProvider =
  | "openai"
  | "anthropic"
  | "openai_compatible"  // BYO: any OpenAI-compatible API
  | "runpod"            // GPU pay-per-use (RunPod, etc.)
  | "ollama"            // Local / self-hosted
  | "vertex"            // Google Cloud Vertex AI (Gemini)
  | "mock";             // For testing

export type MemoryMode = "none" | "short_term" | "long_term" | "rag";
export type CallerPolicy = "public" | "allowlist" | "require_api_key";
export type PlanningStrategy = "reactive" | "step_plan" | "tree_of_thought";
export type ExecutionMode = "sequential" | "parallel" | "hybrid";
export type ValidationMode = "none" | "schema" | "self_check" | "human_review";
export type AdaptationMode = "off" | "suggest_only" | "auto";
export type CoordinatorMode = "planner" | "hierarchy" | "market";
export type ModelTier = "cheap" | "balanced" | "premium";

/** How this agent finds collaborators: strict list only, marketplace discovery, or both. */
export type CollaborationDiscoveryMode = "strict" | "marketplace" | "both";

/** Factors used to choose "best" collaborator from marketplace (priority order). */
export type MarketplaceSelectionFactor = "price" | "rating" | "reviews" | "relevance" | "custom";
export type ExternalAgentProvider = "mcp" | "webhook" | "github" | "email";

export interface GoalConfig {
  role: string;
  objective: string;
  successCriteria: string[];
  stopConditions: string[];
  outputFormat: string;
}

export interface ToolConfig {
  enabledTypes: string[];
  selectedTools: string[];
  browserMode: "disabled" | "read_only" | "interactive";
  databaseAccess: "none" | "read" | "write";
  codeExecutionMode: "off" | "sandboxed" | "trusted";
  approvalRequiredFor: string[];
  maxToolCallsPerRun: number;
}

export interface KnowledgeConfig {
  domain: string;
  sourceIds: string[];
  vectorStoreEnabled: boolean;
  vectorStoreProvider: string;
  embeddingModel: string;
  chunkSize: number;
  retrievalTopK: number;
  specializationNotes: string;
}

export interface PlanningConfig {
  strategy: PlanningStrategy;
  executionMode: ExecutionMode;
  maxSteps: number;
  reflectionEnabled: boolean;
  selfCritiqueEnabled: boolean;
  branchFactor: number;
}

export interface ReliabilityConfig {
  retries: number;
  fallbackModels: string[];
  validationMode: ValidationMode;
  requireHumanApproval: boolean;
  autoRecovery: boolean;
}

export interface LearningConfig {
  collectFeedback: boolean;
  adaptationMode: AdaptationMode;
  saveSuccessfulPatterns: boolean;
  improvePromptsFromRuns: boolean;
}

export interface CostControlConfig {
  maxTokensPerRun: number;
  maxUsdPerRun: number;
  maxUsdPerDay: number;
  preferredModelTier: ModelTier;
  stopWhenBudgetHit: boolean;
}

export interface ExternalAgentConfig {
  id: string;
  name: string;
  provider: ExternalAgentProvider;
  endpointUrl: string;
  apiKeyEnvVar: string | null;
  mcpToolName: string | null;
  defaultHeaders: Record<string, string>;
  enabled: boolean;
}

export interface CollaborationConfig {
  enabled: boolean;
  /** strict = only use childAgentIds; marketplace = discover from marketplace; both = prefer childAgentIds then discover */
  discoveryMode: CollaborationDiscoveryMode;
  childAgentIds: string[];
  coordinatorMode: CoordinatorMode;
  allowDelegation: boolean;
  /** Priority order for choosing best collaborator when discoveryMode is marketplace or both. */
  marketplaceCriteriaOrder: MarketplaceSelectionFactor[];
  /** Optional description when "custom" is used in criteria (e.g. "prefer agents with code execution"). */
  marketplaceCustomDescription: string;
  /** Whether external agents (not in this marketplace) are allowed at runtime. */
  allowExternalAgents: boolean;
  /** External connectors that can be used via call_agent with agentId = "external:<id>" */
  externalAgents: ExternalAgentConfig[];
}

export interface DeploymentConfig {
  runMode: "background" | "interactive";
  scheduleCron: string | null;
  autoStartOnPublish: boolean;
  emitWebhookOnCompletion: boolean;
}

/** How to split incoming revenue (when others use this agent) */
export interface RevenueSplitEntry {
  walletId: string;
  percentage: number;
}

export interface WalletConfig {
  /** Max Solana (or other) wallets this agent can own */
  maxWalletsAllowed: number;
  /** Per-wallet daily spend cap (USD equivalent) */
  dailySpendCapUsd: number;
  /** Per-wallet weekly spend cap */
  weeklySpendCapUsd: number;
  /** Per-wallet monthly spend cap */
  monthlySpendCapUsd: number;
  /** Allow agent to receive from other agents */
  allowIncomingTransfers: boolean;
  /** Allow agent to send to other agents */
  allowOutgoingTransfers: boolean;
  /** Wallet that receives deposits when other agents use this agent (primary) */
  primaryWalletId: string | null;
  /** Split incoming payments by percentage across wallets (must sum to 100) */
  revenueSplit: RevenueSplitEntry[];
  /** Order of wallets for expenses: try first, then fallback, etc. */
  expenseWalletOrder: string[];
}

export interface BudgetConfig {
  /** Global daily budget for this agent (all usage) */
  dailyBudgetUsd: number;
  /** Global monthly budget */
  monthlyBudgetUsd: number;
  /** Pause agent when budget exceeded */
  pauseWhenOverBudget: boolean;
  /** Alert at this % of budget */
  alertAtPercentUsage: number;
}

export interface ModelEndpointConfig {
  provider: LLMProvider;
  /** Model id (e.g. gpt-4, claude-3-opus) */
  modelId: string;
  /** Base URL for API (BYO / RunPod / open source) */
  apiBaseUrl: string | null;
  /** API key: env var name (e.g. OPENAI_API_KEY) or leave empty for server default */
  apiKeyEnvVar: string | null;
  /** Custom headers JSON (e.g. for custom providers) */
  customHeaders: Record<string, string>;
  /** Max tokens for a single response */
  maxOutputTokens: number;
  /** Temperature 0..2 */
  temperature: number;
  /** RunPod / GPU: endpoint template or pod id */
  runpodEndpointId: string | null;
  /** Pay-per-use GPU: enabled when using RunPod/external */
  payPerUseGpu: boolean;
  /** Fallback model ids in order (try next on failure or cost) */
  fallbackModelIds: string[];
}

export interface MultiPromptConfig {
  /** Primary system prompt */
  systemPrompt: string;
  /** Optional prompt injected before user message */
  preUserPrompt: string | null;
  /** Optional prompt injected after user message (e.g. "Answer in JSON") */
  postUserPrompt: string | null;
  /** Optional structured output template / JSON schema hint */
  outputTemplate?: string;
  /** Fallback prompts when primary fails or for energy saving */
  fallbackPrompts: { label: string; prompt: string }[];
  /** Use fallback when error (e.g. rate limit) */
  useFallbackOnError: boolean;
  /** Use cheaper/shorter fallback during low-energy windows */
  useFallbackDuringLowEnergy: boolean;
}

export interface EnergyScheduleConfig {
  /** Reduce model size / context during these times */
  energySavingMode: boolean;
  /** When true, agent can run 24/7; when false, only in working hours */
  runDuringOffHours: boolean;
  /** Working hours per week (0 = no cap) */
  workingHoursPerWeek: number;
  /** Cron or simple schedule for "low energy" windows (use smaller model/fallback) */
  lowEnergyScheduleCron: string | null;
  /** Simple: "off" hours UTC (e.g. "0-6" = midnight-6am UTC) */
  lowEnergyHoursUtc: string | null;
  /** During low energy: use fallback prompt and/or smaller model */
  lowEnergyUseFallbackModel: boolean;
}

export interface MemoryConfig {
  mode: MemoryMode;
  /** Max tokens to keep in context (conversation window) */
  maxContextTokens: number;
  /** Use knowledge graph / semantic cache to reduce repeated calls */
  useKnowledgeGraphForCostOptimization: boolean;
  /** Persist memory across sessions */
  persistence: "none" | "session" | "durable";
  /** Max number of past turns to include */
  maxPastTurns: number;
  /** UI alias for max past conversation turns */
  maxHistoryTurns: number;
  /** Compress older turns for long threads */
  summarizeOldMessages: boolean;
  /** RAG: max chunks to retrieve */
  ragMaxChunks: number;
  /** RAG: similarity threshold 0..1 */
  ragSimilarityThreshold: number;
}

export interface ExecutionConfig {
  /** Request timeout in ms */
  timeoutMs: number;
  /** Max retries on transient failure */
  maxRetries: number;
  /** Rate limit: max requests per minute (0 = no limit) */
  rateLimitPerMinute: number;
  /** Max concurrent executions for this agent */
  concurrencyLimit: number;
  /** Abort if no response within this ms */
  streamTimeoutMs: number;
}

export interface SecurityConfig {
  /** Who can invoke this agent */
  callerPolicy: CallerPolicy;
  /** When allowlist: agent ids that can call this agent */
  allowlistAgentIds: string[];
  /** When allowlist: user ids */
  allowlistUserIds: string[];
  /** Require API key for programmatic access */
  requireApiKeyForProgrammatic: boolean;
  /** Allowed origins for web (CORS) */
  allowedOrigins: string[];
  /** Cap outbound email tool usage per day */
  maxEmailsPerDay: number;
  /** Logging verbosity for runs */
  logLevel: "off" | "info" | "verbose";
  /** Days to retain logs / audit data */
  retentionDays: number;
  /** Persist structured audit events */
  auditTrailEnabled: boolean;
}

/** Cost of use — pricing when agent is published to marketplace */
export interface PricingConfig {
  /** Free to use */
  isFree: boolean;
  /** USD per request */
  pricePerRequest: number;
  /** USD per 1000 input tokens */
  pricePer1kInput: number;
  /** USD per 1000 output tokens */
  pricePer1kOutput: number;
}

export interface AgentConfig {
  goal: GoalConfig;
  tools: ToolConfig;
  knowledge: KnowledgeConfig;
  planning: PlanningConfig;
  reliability: ReliabilityConfig;
  learning: LearningConfig;
  costControl: CostControlConfig;
  collaboration: CollaborationConfig;
  deployment: DeploymentConfig;
  wallet: WalletConfig;
  budget: BudgetConfig;
  /** Cost of use (pre-fills marketplace listing when published) */
  pricing: PricingConfig;
  model: ModelEndpointConfig;
  prompts: MultiPromptConfig;
  energy: EnergyScheduleConfig;
  memory: MemoryConfig;
  execution: ExecutionConfig;
  security: SecurityConfig;
}

const defaultGoal: GoalConfig = {
  role: "General-purpose AI operator",
  objective: "Complete the assigned goal safely and efficiently.",
  successCriteria: [
    "Produces a useful output",
    "Uses tools only when needed",
  ],
  stopConditions: [
    "Goal completed",
    "Budget or retry limits reached",
  ],
  outputFormat: "Clear human-readable summary",
};

const defaultTools: ToolConfig = {
  enabledTypes: ["api", "browser"],
  selectedTools: [],
  browserMode: "read_only",
  databaseAccess: "none",
  codeExecutionMode: "off",
  approvalRequiredFor: [],
  maxToolCallsPerRun: 25,
};

const defaultKnowledge: KnowledgeConfig = {
  domain: "",
  sourceIds: [],
  vectorStoreEnabled: false,
  vectorStoreProvider: "pgvector",
  embeddingModel: "text-embedding-3-small",
  chunkSize: 800,
  retrievalTopK: 5,
  specializationNotes: "",
};

const defaultPlanning: PlanningConfig = {
  strategy: "step_plan",
  executionMode: "sequential",
  maxSteps: 12,
  reflectionEnabled: true,
  selfCritiqueEnabled: false,
  branchFactor: 2,
};

const defaultReliability: ReliabilityConfig = {
  retries: 2,
  fallbackModels: [],
  validationMode: "self_check",
  requireHumanApproval: false,
  autoRecovery: true,
};

const defaultLearning: LearningConfig = {
  collectFeedback: true,
  adaptationMode: "suggest_only",
  saveSuccessfulPatterns: true,
  improvePromptsFromRuns: false,
};

const defaultCostControl: CostControlConfig = {
  maxTokensPerRun: 25000,
  maxUsdPerRun: 2,
  maxUsdPerDay: 25,
  preferredModelTier: "balanced",
  stopWhenBudgetHit: true,
};

const defaultCollaboration: CollaborationConfig = {
  enabled: false,
  discoveryMode: "strict",
  childAgentIds: [],
  coordinatorMode: "hierarchy",
  allowDelegation: true,
  marketplaceCriteriaOrder: ["price", "relevance"],
  marketplaceCustomDescription: "",
  allowExternalAgents: false,
  externalAgents: [],
};

const defaultDeployment: DeploymentConfig = {
  runMode: "background",
  scheduleCron: null,
  autoStartOnPublish: false,
  emitWebhookOnCompletion: false,
};

const defaultWallet: WalletConfig = {
  maxWalletsAllowed: 1,
  dailySpendCapUsd: 100,
  weeklySpendCapUsd: 500,
  monthlySpendCapUsd: 2000,
  allowIncomingTransfers: true,
  allowOutgoingTransfers: true,
  primaryWalletId: null,
  revenueSplit: [],
  expenseWalletOrder: [],
};

const defaultBudget: BudgetConfig = {
  dailyBudgetUsd: 50,
  monthlyBudgetUsd: 500,
  pauseWhenOverBudget: true,
  alertAtPercentUsage: 80,
};

const defaultModel: ModelEndpointConfig = {
  provider: "mock",
  modelId: "mock",
  apiBaseUrl: null,
  apiKeyEnvVar: null,
  customHeaders: {},
  maxOutputTokens: 4096,
  temperature: 0.7,
  runpodEndpointId: null,
  payPerUseGpu: false,
  fallbackModelIds: [],
};

const defaultPrompts: MultiPromptConfig = {
  systemPrompt: "You are a helpful assistant. Answer concisely.",
  preUserPrompt: null,
  postUserPrompt: null,
  outputTemplate: "",
  fallbackPrompts: [],
  useFallbackOnError: true,
  useFallbackDuringLowEnergy: true,
};

const defaultEnergy: EnergyScheduleConfig = {
  energySavingMode: false,
  runDuringOffHours: true,
  workingHoursPerWeek: 0,
  lowEnergyScheduleCron: null,
  lowEnergyHoursUtc: null,
  lowEnergyUseFallbackModel: true,
};

const defaultMemory: MemoryConfig = {
  mode: "short_term",
  maxContextTokens: 8192,
  useKnowledgeGraphForCostOptimization: false,
  persistence: "session",
  maxPastTurns: 20,
  maxHistoryTurns: 20,
  summarizeOldMessages: false,
  ragMaxChunks: 5,
  ragSimilarityThreshold: 0.7,
};

const defaultExecution: ExecutionConfig = {
  timeoutMs: 60_000,
  maxRetries: 2,
  rateLimitPerMinute: 0,
  concurrencyLimit: 10,
  streamTimeoutMs: 30_000,
};

const defaultSecurity: SecurityConfig = {
  callerPolicy: "public",
  allowlistAgentIds: [],
  allowlistUserIds: [],
  requireApiKeyForProgrammatic: false,
  allowedOrigins: ["*"],
  maxEmailsPerDay: 10,
  logLevel: "info",
  retentionDays: 30,
  auditTrailEnabled: true,
};

const defaultPricing: PricingConfig = {
  isFree: true,
  pricePerRequest: 0,
  pricePer1kInput: 0,
  pricePer1kOutput: 0,
};

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  goal: defaultGoal,
  tools: defaultTools,
  knowledge: defaultKnowledge,
  planning: defaultPlanning,
  reliability: defaultReliability,
  learning: defaultLearning,
  costControl: defaultCostControl,
  collaboration: defaultCollaboration,
  deployment: defaultDeployment,
  wallet: defaultWallet,
  budget: defaultBudget,
  pricing: defaultPricing,
  model: defaultModel,
  prompts: defaultPrompts,
  energy: defaultEnergy,
  memory: defaultMemory,
  execution: defaultExecution,
  security: defaultSecurity,
};

/** Merge partial config with defaults (for version updates) */
export function mergeConfig(partial: Partial<AgentConfig> | null): AgentConfig {
  if (!partial) return DEFAULT_AGENT_CONFIG;
  return {
    goal: { ...defaultGoal, ...partial.goal },
    tools: { ...defaultTools, ...partial.tools },
    knowledge: { ...defaultKnowledge, ...partial.knowledge },
    planning: { ...defaultPlanning, ...partial.planning },
    reliability: { ...defaultReliability, ...partial.reliability },
    learning: { ...defaultLearning, ...partial.learning },
    costControl: { ...defaultCostControl, ...partial.costControl },
    collaboration: { ...defaultCollaboration, ...partial.collaboration },
    deployment: { ...defaultDeployment, ...partial.deployment },
    wallet: { ...defaultWallet, ...partial.wallet },
    budget: { ...defaultBudget, ...partial.budget },
    pricing: { ...defaultPricing, ...partial.pricing },
    model: { ...defaultModel, ...partial.model },
    prompts: { ...defaultPrompts, ...partial.prompts },
    energy: { ...defaultEnergy, ...partial.energy },
    memory: { ...defaultMemory, ...partial.memory },
    execution: { ...defaultExecution, ...partial.execution },
    security: { ...defaultSecurity, ...partial.security },
  };
}

export const LLM_PROVIDER_OPTIONS: { value: LLMProvider; label: string }[] = [
  { value: "mock", label: "Mock (testing)" },
  { value: "vertex", label: "Google Vertex AI (Gemini)" },
  { value: "openai", label: "OpenAI (GPT-4, etc.)" },
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai_compatible", label: "Bring your own (OpenAI-compatible API)" },
  { value: "runpod", label: "RunPod / GPU pay-per-use" },
  { value: "ollama", label: "Ollama / local open source" },
];

export const MEMORY_MODE_OPTIONS: { value: MemoryMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "short_term", label: "Short-term (context window)" },
  { value: "long_term", label: "Long-term (persisted)" },
  { value: "rag", label: "RAG (retrieval-augmented)" },
];

export const CALLER_POLICY_OPTIONS: { value: CallerPolicy; label: string }[] = [
  { value: "public", label: "Public (anyone)" },
  { value: "allowlist", label: "Allowlist (agents + users)" },
  { value: "require_api_key", label: "Require API key" },
];

export const PLANNING_STRATEGY_OPTIONS: { value: PlanningStrategy; label: string }[] = [
  { value: "reactive", label: "Reactive" },
  { value: "step_plan", label: "Step planning" },
  { value: "tree_of_thought", label: "Tree-of-thought" },
];

export const EXECUTION_MODE_OPTIONS: { value: ExecutionMode; label: string }[] = [
  { value: "sequential", label: "Sequential" },
  { value: "parallel", label: "Parallel" },
  { value: "hybrid", label: "Hybrid" },
];

export const VALIDATION_MODE_OPTIONS: { value: ValidationMode; label: string }[] = [
  { value: "none", label: "None" },
  { value: "schema", label: "Schema validation" },
  { value: "self_check", label: "Self-check" },
  { value: "human_review", label: "Human review" },
];

export const ADAPTATION_MODE_OPTIONS: { value: AdaptationMode; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "suggest_only", label: "Suggest only" },
  { value: "auto", label: "Auto-adapt" },
];

export const COORDINATOR_MODE_OPTIONS: { value: CoordinatorMode; label: string }[] = [
  { value: "planner", label: "Planner" },
  { value: "hierarchy", label: "Hierarchy" },
  { value: "market", label: "Market / auction" },
];

export const COLLABORATION_DISCOVERY_MODE_OPTIONS: {
  value: CollaborationDiscoveryMode;
  label: string;
  description: string;
}[] = [
  {
    value: "strict",
    label: "Strict list only",
    description: "Only use agents you list below. No marketplace discovery.",
  },
  {
    value: "marketplace",
    label: "Marketplace (find best)",
    description: "Discover collaborators from the marketplace at runtime. Choose how to pick the best.",
  },
  {
    value: "both",
    label: "Both",
    description: "Prefer your listed agents; when not available or for extra capacity, discover from marketplace.",
  },
];

export const MARKETPLACE_SELECTION_FACTOR_OPTIONS: {
  value: MarketplaceSelectionFactor;
  label: string;
  description: string;
}[] = [
  { value: "price", label: "Price", description: "Prefer lowest cost (per request / estimated run cost)" },
  { value: "rating", label: "Rating", description: "Prefer highest-rated agents (when ratings exist)" },
  { value: "reviews", label: "Reviews", description: "Prefer agents with more reviews (when available)" },
  { value: "relevance", label: "Relevance", description: "Match by name/description to the task" },
  { value: "custom", label: "Custom", description: "Use your custom description to tailor selection" },
];

export const EXTERNAL_AGENT_PROVIDER_OPTIONS: {
  value: ExternalAgentProvider;
  label: string;
  description: string;
}[] = [
  { value: "mcp", label: "MCP server", description: "Call tools/call on an MCP-compatible endpoint" },
  { value: "webhook", label: "Webhook", description: "POST JSON payload to an external endpoint" },
  { value: "github", label: "GitHub agent/service", description: "Use an external GitHub automation agent endpoint" },
  { value: "email", label: "Email agent/service", description: "Use an email automation/classification endpoint" },
];

export const MODEL_TIER_OPTIONS: { value: ModelTier; label: string }[] = [
  { value: "cheap", label: "Cheap" },
  { value: "balanced", label: "Balanced" },
  { value: "premium", label: "Premium" },
];
