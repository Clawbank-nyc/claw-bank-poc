/**
 * Tool security model — narrow, safe tool wrappers only.
 * Each tool has: input schema, output schema, auth mode, tenant isolation, audit, rate limit, optional approval.
 */

import { z } from "zod";

export type AuthMode = "none" | "org_secret" | "per_run_token";

export interface ToolDefinition {
  key: string;
  name: string;
  description: string;
  inputSchema: z.ZodType<unknown>;
  outputSchema?: z.ZodType<unknown>;
  authMode: AuthMode;
  requiresApproval: boolean;
  /** Rate limit: max calls per run (optional) */
  maxCallsPerRun?: number;
}

/** Registry of allowed tools. Only these can be bound to agents. */
const registry: Map<string, ToolDefinition> = new Map();

export function registerTool(def: ToolDefinition): void {
  registry.set(def.key, def);
}

export function getTool(key: string): ToolDefinition | undefined {
  return registry.get(key);
}

export function listTools(): ToolDefinition[] {
  return Array.from(registry.values());
}

/** Validate tool input against schema. Returns parsed value or throws. */
export function validateToolInput(toolKey: string, input: unknown): unknown {
  const tool = registry.get(toolKey);
  if (!tool) throw new Error(`Unknown tool: ${toolKey}`);
  return tool.inputSchema.parse(input);
}

// --- Example tool definitions (register in app bootstrap) ---------------------

const SendReportEmailInput = z.object({
  to: z.string().email(),
  subject: z.string(),
  body: z.string(),
  replyToRef: z.string().optional(),
});

const PostSlackMessageInput = z.object({
  channelId: z.string(),
  text: z.string(),
  threadTs: z.string().optional(),
});

const QueryResearchDatabaseInput = z.object({
  query: z.string(),
  params: z.record(z.unknown()).optional(),
  limit: z.number().int().positive().max(100).optional(),
});

const VectorSearchInput = z.object({
  collectionRef: z.string(),
  embedding: z.array(z.number()).optional(),
  queryText: z.string().optional(),
  topK: z.number().int().positive().max(20).optional(),
});

const FetchWebPageInput = z.object({
  url: z.string().url(),
  waitForSelector: z.string().optional(),
  timeoutMs: z.number().int().positive().max(30000).optional(),
});

const RunAnalysisCodeInput = z.object({
  code: z.string(),
  language: z.enum(["python", "javascript"]),
  timeoutMs: z.number().int().positive().max(10000).optional(),
});

export function registerDefaultTools(): void {
  registerTool({
    key: "sendReportEmail",
    name: "Send Report Email",
    description: "Send an email report to a recipient. Uses org-configured SMTP.",
    inputSchema: SendReportEmailInput,
    authMode: "org_secret",
    requiresApproval: true,
    maxCallsPerRun: 10,
  });
  registerTool({
    key: "postSlackMessage",
    name: "Post Slack Message",
    description: "Post a message to a Slack channel.",
    inputSchema: PostSlackMessageInput,
    authMode: "org_secret",
    requiresApproval: false,
    maxCallsPerRun: 20,
  });
  registerTool({
    key: "queryResearchDatabase",
    name: "Query Research Database",
    description: "Run a read-only or parameterized query against the research DB.",
    inputSchema: QueryResearchDatabaseInput,
    authMode: "org_secret",
    requiresApproval: false,
    maxCallsPerRun: 50,
  });
  registerTool({
    key: "upsertResearchRecord",
    name: "Upsert Research Record",
    description: "Insert or update a record in the research DB (audited).",
    inputSchema: z.object({ table: z.string(), data: z.record(z.unknown()), idKey: z.string().optional() }),
    authMode: "org_secret",
    requiresApproval: true,
    maxCallsPerRun: 20,
  });
  registerTool({
    key: "vectorSearch",
    name: "Vector Search",
    description: "Search a vector store by embedding or query text.",
    inputSchema: VectorSearchInput,
    authMode: "org_secret",
    requiresApproval: false,
    maxCallsPerRun: 30,
  });
  registerTool({
    key: "fetchWebPage",
    name: "Fetch Web Page",
    description: "Fetch and extract content from a URL (no JS execution by default).",
    inputSchema: FetchWebPageInput,
    authMode: "none",
    requiresApproval: false,
    maxCallsPerRun: 20,
  });
  registerTool({
    key: "browseAndExtract",
    name: "Browse and Extract",
    description: "Browser automation: navigate and extract (sandboxed).",
    inputSchema: z.object({ url: z.string().url(), instructions: z.string(), timeoutMs: z.number().optional() }),
    authMode: "none",
    requiresApproval: true,
    maxCallsPerRun: 5,
  });
  registerTool({
    key: "runAnalysisCode",
    name: "Run Analysis Code",
    description: "Execute sandboxed Python or JavaScript for analysis.",
    inputSchema: RunAnalysisCodeInput,
    authMode: "none",
    requiresApproval: true,
    maxCallsPerRun: 5,
  });
}
