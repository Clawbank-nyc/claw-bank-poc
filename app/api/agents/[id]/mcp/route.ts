import { NextRequest, NextResponse } from "next/server";
import { getToolsForAgent, callAgentMcpTool } from "@/lib/agent-mcp";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";

/**
 * MCP-compatible JSON-RPC 2.0 endpoint for one agent.
 * POST body: { "jsonrpc": "2.0", "id": 1, "method": "tools/list" | "tools/call", "params": { ... } }
 * Clients use this to discover and invoke an agent's tools (run, get_info, list_capabilities, etc.).
 */

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id: number | string | null;
  method: string;
  params?: Record<string, unknown>;
};

function jsonRpcError(id: number | string | null, code: number, message: string) {
  return NextResponse.json({
    jsonrpc: "2.0",
    id,
    error: { code, message },
  });
}

function jsonRpcResult(id: number | string | null, result: unknown) {
  return NextResponse.json({
    jsonrpc: "2.0",
    id,
    result,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: agentId } = await params;
  const gate = await requireSessionAndOwnedAgent(agentId);
  if (!gate.ok) return gate.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonRpcError(null, -32700, "Parse error");
  }
  const rpc = body as JsonRpcRequest;
  if (rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") {
    return jsonRpcError(rpc.id ?? null, -32600, "Invalid Request");
  }

  const id = rpc.id ?? null;
  const method = rpc.method;
  const paramsIn = rpc.params ?? {};

  if (method === "tools/list") {
    const tools = await getToolsForAgent(agentId);
    return jsonRpcResult(id, {
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
      })),
    });
  }

  if (method === "tools/call") {
    const { name, arguments: args } = paramsIn as {
      name?: string;
      arguments?: Record<string, unknown>;
    };
    if (!name || typeof name !== "string") {
      return jsonRpcError(id, -32602, "Invalid params: missing tool name");
    }
    const consumerId =
      (paramsIn as { consumerId?: string }).consumerId ?? "mcp-client";
    const consumerType =
      (paramsIn as { consumerType?: "user" | "agent" }).consumerType ?? "user";
    const result = await callAgentMcpTool(
      agentId,
      name,
      args ?? {},
      { id: consumerId, type: consumerType }
    );
    return jsonRpcResult(id, {
      content: result.content,
      isError: result.isError,
    });
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
