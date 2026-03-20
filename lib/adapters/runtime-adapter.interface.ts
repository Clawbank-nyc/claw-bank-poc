/**
 * Runtime adapter interface — pluggable execution plane.
 * Implementations: BedrockAgentCoreAdapter, (future) AzureAgentAdapter, etc.
 * Our control plane never executes agents; it invokes the runtime via this interface.
 */

import type { AgentSpec } from "@/lib/agent-spec";

/** Resolved config for runtime (secrets resolved server-side; never stored or logged) */
export interface ResolvedRuntimeConfig {
  organizationId: string;
  agentId: string;
  agentVersionId: string;
  spec: AgentSpec;
  /** Resolved secrets: key -> value. Caller must clear after use. */
  resolvedSecrets: Record<string, string>;
  /** Correlation ID for observability */
  correlationId: string;
}

/** Request to invoke a run */
export interface InvokeRunRequest extends ResolvedRuntimeConfig {
  runId: string;
  triggerType: string;
  input: {
    message: string;
    metadata?: Record<string, unknown>;
  };
}

/** Stream event from runtime */
export type RunStreamEvent =
  | { type: "started"; runId: string; sessionId?: string }
  | { type: "progress"; step?: string; message?: string }
  | { type: "tool_call"; toolKey: string; inputSummary?: string }
  | { type: "log"; level: string; message: string }
  | { type: "completed"; resultSummary?: string; usage?: RunUsage }
  | { type: "failed"; error: string };

export interface RunUsage {
  inputTokens?: number;
  outputTokens?: number;
  toolCalls?: number;
}

/** Deployment result from provider */
export interface DeploymentResult {
  providerDeploymentId: string;
  status: "active" | "failed";
  message?: string;
}

/** Adapter interface */
export interface RuntimeAdapter {
  readonly name: string;

  /**
   * Create or update the hosted runtime for this agent version.
   * Called when agent is created/updated and deployment is requested.
   */
  deploy(config: ResolvedRuntimeConfig): Promise<DeploymentResult>;

  /**
   * Invoke a run. Streams events back via onEvent.
   * Returns final result or throws on fatal error.
   */
  invoke(
    request: InvokeRunRequest,
    onEvent: (event: RunStreamEvent) => void | Promise<void>
  ): Promise<{ resultSummary?: string; usage?: RunUsage; error?: string }>;

  /**
   * Stop a running session (if supported).
   */
  stop?(runId: string, sessionId: string): Promise<void>;

  /**
   * Optional: stream logs for a run (e.g. from provider's observability).
   */
  streamLogs?(runId: string, sessionId: string, onLog: (line: string) => void): Promise<void>;
}
