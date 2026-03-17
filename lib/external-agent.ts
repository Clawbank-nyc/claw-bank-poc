import type { CollaborationConfig, ExternalAgentConfig } from "./agent-config";

type ExternalInvokeInput = {
  message: string;
  callerAgentId: string;
};

type ExternalInvokeResult = {
  response: string;
  provider: ExternalAgentConfig["provider"];
  externalId: string;
};

function parseTextFromUnknown(payload: unknown): string {
  if (typeof payload === "string") return payload;
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (typeof obj.response === "string") return obj.response;
    if (typeof obj.output === "string") return obj.output;
    if (typeof obj.message === "string") return obj.message;
  }
  return JSON.stringify(payload);
}

export function resolveExternalAgent(
  collaboration: CollaborationConfig,
  stepAgentId?: string
): ExternalAgentConfig | null {
  if (!collaboration.allowExternalAgents) return null;
  if (!stepAgentId) return null;

  const externalId = stepAgentId.startsWith("external:")
    ? stepAgentId.slice("external:".length)
    : stepAgentId;

  if (!externalId) return null;
  return (
    collaboration.externalAgents.find((a) => a.enabled && a.id === externalId) ??
    null
  );
}

async function callMcpExternalAgent(
  external: ExternalAgentConfig,
  input: ExternalInvokeInput
): Promise<string> {
  const url = external.endpointUrl.trim();
  if (!url) throw new Error(`External MCP agent "${external.id}" has no endpoint URL`);

  const apiKey =
    external.apiKeyEnvVar && process.env[external.apiKeyEnvVar]
      ? process.env[external.apiKeyEnvVar]
      : null;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...external.defaultHeaders,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: `ext-${Date.now()}`,
      method: "tools/call",
      params: {
        name: external.mcpToolName || "run",
        arguments: {
          message: input.message,
          callerAgentId: input.callerAgentId,
        },
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`External MCP call failed (${res.status})`);
  }

  const data = (await res.json()) as {
    error?: { message?: string };
    result?: { content?: unknown; output?: unknown };
  };

  if (data.error?.message) {
    throw new Error(data.error.message);
  }

  const content = data.result?.content ?? data.result?.output;
  if (Array.isArray(content)) {
    const textItem = content.find(
      (x) => x && typeof x === "object" && "text" in (x as Record<string, unknown>)
    ) as { text?: string } | undefined;
    if (textItem?.text) return textItem.text;
  }
  return parseTextFromUnknown(content ?? "");
}

async function callHttpExternalAgent(
  external: ExternalAgentConfig,
  input: ExternalInvokeInput
): Promise<string> {
  const url = external.endpointUrl.trim();
  if (!url) throw new Error(`External agent "${external.id}" has no endpoint URL`);

  const apiKey =
    external.apiKeyEnvVar && process.env[external.apiKeyEnvVar]
      ? process.env[external.apiKeyEnvVar]
      : null;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      ...external.defaultHeaders,
    },
    body: JSON.stringify({
      message: input.message,
      callerAgentId: input.callerAgentId,
      provider: external.provider,
      externalAgentId: external.id,
    }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`External ${external.provider} call failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = await res.json();
    return parseTextFromUnknown(json);
  }
  return res.text();
}

export async function invokeExternalAgent(
  external: ExternalAgentConfig,
  input: ExternalInvokeInput
): Promise<ExternalInvokeResult> {
  const response =
    external.provider === "mcp"
      ? await callMcpExternalAgent(external, input)
      : await callHttpExternalAgent(external, input);

  return {
    response,
    provider: external.provider,
    externalId: external.id,
  };
}
