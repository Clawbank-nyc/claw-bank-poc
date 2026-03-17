import { executeAgent } from "./agent-execution";

export type GraphNode = { id: string; agentId: string };
export type GraphEdge = { source: string; target: string };

/**
 * Run a graph of agents: topological order, pass output along edges.
 * Roots (no incoming edges) receive nodePrompts[nodeId] ?? initialPrompt; others receive merged output from predecessors.
 */
export async function runGraph(
  nodes: GraphNode[],
  edges: GraphEdge[],
  initialPrompt: string,
  consumerId: string = "graph-run",
  nodePrompts?: Record<string, string>
): Promise<{
  outputs: Record<string, string>;
  order: string[];
  errors: Record<string, string>;
  costs: Record<string, number>;
  totalCost: number;
}> {
  const nodeIds = new Set(nodes.map((n) => n.id));
  const agentByNodeId = new Map(nodes.map((n) => [n.id, n.agentId]));

  const inEdges = new Map<string, string[]>();
  const outEdges = new Map<string, string[]>();
  for (const n of nodes) {
    inEdges.set(n.id, []);
    outEdges.set(n.id, []);
  }
  for (const e of edges) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target)) continue;
    inEdges.get(e.target)!.push(e.source);
    outEdges.get(e.source)!.push(e.target);
  }

  const order: string[] = [];
  const inDegree = new Map<string, number>();
  nodes.forEach((n) => inDegree.set(n.id, 0));
  for (const e of edges) {
    if (nodeIds.has(e.source) && nodeIds.has(e.target))
      inDegree.set(e.target, inDegree.get(e.target)! + 1);
  }
  const queue = [...nodes].filter((n) => inDegree.get(n.id) === 0).map((n) => n.id);
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of outEdges.get(id) ?? []) {
      inDegree.set(next, inDegree.get(next)! - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }

  const outputs: Record<string, string> = {};
  const errors: Record<string, string> = {};
  const costs: Record<string, number> = {};
  let totalCost = 0;

  for (const nodeId of order) {
    const agentId = agentByNodeId.get(nodeId);
    if (!agentId) continue;

    const predecessors = inEdges.get(nodeId) ?? [];
    const rootPrompt = (nodePrompts && nodePrompts[nodeId]) ?? initialPrompt;
    const input =
      predecessors.length === 0
        ? rootPrompt
        : predecessors
            .map((p) => outputs[p])
            .filter(Boolean)
            .join("\n\n---\n\n") || rootPrompt;

    try {
      const result = await executeAgent(
        agentId,
        0,
        { message: input },
        { id: consumerId, type: "user" }
      );
      outputs[nodeId] = result.response;
      const c = result.cost ?? 0;
      costs[nodeId] = c;
      totalCost += c;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Execution failed";
      errors[nodeId] = msg;
      outputs[nodeId] = `[Error: ${msg}]`;
      costs[nodeId] = 0;
    }
  }

  return { outputs, order, errors, costs, totalCost };
}
