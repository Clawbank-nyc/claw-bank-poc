/**
 * Expose each agent as an MCP-compatible server: list tools and call tools.
 * Clients discover what an agent can do and invoke it by need (run, get_info, capabilities).
 * See README "Agents as MCP servers".
 */

import { prisma } from "./db";
import { mergeConfig, type AgentConfig } from "./agent-config";
import { executeAgent } from "./agent-execution";

export type McpTool = {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, { type: string; description?: string }>;
    required?: string[];
  };
};

/** Build MCP tool list for an agent from its config and capabilities. */
export async function getToolsForAgent(agentId: string): Promise<McpTool[]> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { listing: true },
  });
  if (!agent) return [];

  let config: AgentConfig;
  try {
    const raw = (agent as { config?: string | null }).config;
    config = raw ? mergeConfig(JSON.parse(raw) as Partial<AgentConfig>) : mergeConfig(null);
  } catch {
    config = mergeConfig(null);
  }

  const tools: McpTool[] = [
    {
      name: "run",
      description: `Run this agent with a message. Returns the agent's response. Use for task execution, Q&A, or any single-turn interaction with "${agent.name}".`,
      inputSchema: {
        type: "object",
        properties: {
          message: { type: "string", description: "Input message or task for the agent" },
          version: { type: "number", description: "Optional agent version (default: latest)" },
        },
        required: ["message"],
      },
    },
    {
      name: "get_info",
      description: `Get this agent's name, description, and high-level capabilities (goal, enabled tool types, collaboration mode). Use to decide how to use the agent.`,
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
    {
      name: "list_capabilities",
      description: "List what this agent can do: enabled tool types (api, browser, database, code, etc.), collaboration mode, and whether it can discover other agents from the marketplace.",
      inputSchema: {
        type: "object",
        properties: {},
      },
    },
  ];

  // Expose each enabled tool type as a capability descriptor (client can then call "run" with appropriate context)
  const enabled = config.tools?.enabledTypes ?? [];
  if (enabled.length > 0) {
    const labels: Record<string, string> = {
      api: "Call external APIs",
      browser: "Browser automation (read or interact with pages)",
      database: "Database access (read/write per config)",
      code: "Code execution (sandboxed or trusted per config)",
      webhook: "Webhooks and callbacks",
      filesystem: "File operations",
    };
    tools.push({
      name: "capabilities_detail",
      description: `This agent has the following tool types enabled: ${enabled.join(", ")}. Each can be used when you call "run" with a message that requires that capability.`,
      inputSchema: {
        type: "object",
        properties: {
          tool_type: {
            type: "string",
            description: `One of: ${enabled.join(", ")}. Returns description for that capability.`,
          },
        },
      },
    });
  }

  return tools;
}

/** Execute an MCP tool for an agent. Returns MCP result content. */
export async function callAgentMcpTool(
  agentId: string,
  toolName: string,
  args: Record<string, unknown>,
  consumer: { id: string; type: "user" | "agent" }
): Promise<{ content: { type: "text"; text: string }[]; isError: boolean }> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    include: { listing: true },
  });
  if (!agent) {
    return {
      content: [{ type: "text", text: `Agent not found: ${agentId}` }],
      isError: true,
    };
  }

  let config: AgentConfig;
  try {
    const raw = (agent as { config?: string | null }).config;
    config = raw ? mergeConfig(JSON.parse(raw) as Partial<AgentConfig>) : mergeConfig(null);
  } catch {
    config = mergeConfig(null);
  }

  if (toolName === "run") {
    const message = typeof args.message === "string" ? args.message : "";
    const version = typeof args.version === "number" ? args.version : 0;
    if (!message) {
      return {
        content: [{ type: "text", text: "Missing required argument: message" }],
        isError: true,
      };
    }
    try {
      const result = await executeAgent(
        agentId,
        version,
        { message },
        consumer
      );
      return {
        content: [{ type: "text", text: result.response }],
        isError: false,
      };
    } catch (e) {
      const text = e instanceof Error ? e.message : "Execution failed";
      return { content: [{ type: "text", text }], isError: true };
    }
  }

  if (toolName === "get_info") {
    const goal = config.goal;
    const info = {
      name: agent.name,
      description: agent.description ?? "",
      goal: goal?.objective ?? "",
      role: goal?.role ?? "",
      enabledToolTypes: config.tools?.enabledTypes ?? [],
      collaborationEnabled: config.collaboration?.enabled ?? false,
      discoveryMode: config.collaboration?.discoveryMode ?? "strict",
    };
    return {
      content: [{ type: "text", text: JSON.stringify(info, null, 2) }],
      isError: false,
    };
  }

  if (toolName === "list_capabilities") {
    const caps = {
      enabledToolTypes: config.tools?.enabledTypes ?? [],
      browserMode: config.tools?.browserMode ?? "disabled",
      databaseAccess: config.tools?.databaseAccess ?? "none",
      codeExecutionMode: config.tools?.codeExecutionMode ?? "off",
      collaborationEnabled: config.collaboration?.enabled ?? false,
      discoveryMode: config.collaboration?.discoveryMode ?? "strict",
      canUseMarketplace: (config.collaboration?.discoveryMode === "marketplace" || config.collaboration?.discoveryMode === "both") ?? false,
    };
    return {
      content: [{ type: "text", text: JSON.stringify(caps, null, 2) }],
      isError: false,
    };
  }

  if (toolName === "capabilities_detail") {
    const toolType = typeof args.tool_type === "string" ? args.tool_type : "";
    const enabled = config.tools?.enabledTypes ?? [];
    const labels: Record<string, string> = {
      api: "Call external APIs",
      browser: "Browser automation (read or interact with pages)",
      database: "Database access (read/write per config)",
      code: "Code execution (sandboxed or trusted per config)",
      webhook: "Webhooks and callbacks",
      filesystem: "File operations",
    };
    if (toolType && enabled.includes(toolType)) {
      return {
        content: [{ type: "text", text: labels[toolType] ?? toolType }],
        isError: false,
      };
    }
    return {
      content: [{ type: "text", text: `Enabled types: ${enabled.join(", ")}. Use one of these for tool_type.` }],
      isError: false,
    };
  }

  return {
    content: [{ type: "text", text: `Unknown tool: ${toolName}` }],
    isError: true,
  };
}
