"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ReactFlow, {
  Background,
  Controls,
  Edge,
  Node,
  NodeProps,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  Connection,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";

type Agent = {
  id: string;
  name: string;
  listing?: {
    isFree: boolean;
    pricePerRequest: number;
    pricePer1kInput: number;
    pricePer1kOutput: number;
    estimatedBaseCost?: number;
  } | null;
};

function agentPriceLabel(agent: Agent): string {
  if (!agent.listing) return "—";
  if (agent.listing.isFree) return "Free";
  return `$${agent.listing.pricePerRequest.toFixed(4)}/req`;
}

type AgentNodeData = {
  agentId: string;
  agentName: string;
  initialPrompt?: string;
  priceLabel?: string;
};

type SavedWorkflowRow = {
  id: string;
  name: string;
  ownerId?: string | null;
  initialPrompt: string;
  nodes: string;
  edges: string;
  createdAt: string;
  updatedAt: string;
};

function AgentNode({ data, selected }: NodeProps<AgentNodeData>) {
  return (
    <div
      className={`px-4 py-3 rounded-lg border-2 min-w-[180px] transition-all duration-200 ${
        selected
          ? "border-term-cyan bg-term-pane shadow-[0_0_0_2px_var(--term-cyan),0_0_20px_var(--term-cyan)]"
          : "border-term-border bg-term-pane shadow-lg"
      }`}
    >
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-term-cyan" />
      <div className="font-semibold text-term-cyan">{data.agentName || "Agent"}</div>
      <div className="text-xs text-term-muted mt-0.5 truncate max-w-[160px]">{data.agentId}</div>
      {data.priceLabel != null && (
        <div className="text-xs text-term-green mt-1">{data.priceLabel}</div>
      )}
      {data.initialPrompt != null && data.initialPrompt !== "" && (
        <div className="text-xs text-term-amber mt-1 truncate max-w-[160px]" title={data.initialPrompt}>
          📝 {data.initialPrompt.length > 30 ? `${data.initialPrompt.slice(0, 30)}…` : data.initialPrompt}
        </div>
      )}
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-term-green" />
    </div>
  );
}

const nodeTypes = { agent: AgentNode };

function parseWorkflowIntoNodesEdges(
  row: SavedWorkflowRow,
  agents: Agent[]
): { nodes: Node<AgentNodeData>[]; edges: Edge[] } {
  const rawNodes = JSON.parse(row.nodes) as { id: string; agentId: string; initialPrompt?: string }[];
  const rawEdges = JSON.parse(row.edges) as { source: string; target: string }[];
  const nodes: Node<AgentNodeData>[] = rawNodes.map((n, idx) => {
    const agent = agents.find((a) => a.id === n.agentId);
    return {
      id: n.id,
      type: "agent",
      position: { x: 250 + idx * 30, y: 100 + (idx % 4) * 120 },
      data: {
        agentId: n.agentId,
        agentName: agent?.name ?? n.agentId.slice(0, 8),
        initialPrompt: n.initialPrompt ?? "",
        priceLabel: agent ? agentPriceLabel(agent) : "—",
      },
    };
  });
  return { nodes, edges: rawEdges as Edge[] };
}

function GraphEditorInner({ workflowId }: { workflowId?: string }) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [initialPrompt, setInitialPrompt] = useState("");
  const [workflowName, setWorkflowName] = useState("Untitled workflow");
  const [workflows, setWorkflows] = useState<SavedWorkflowRow[]>([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState("");
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [result, setResult] = useState<{
    outputs: Record<string, string>;
    order: string[];
    errors: Record<string, string>;
    costs: Record<string, number>;
    totalCost: number;
  } | null>(null);

  useEffect(() => {
    fetch("/api/agents")
      .then((r) => r.json())
      .then((list) => setAgents(Array.isArray(list) ? list : []))
      .catch(() => setAgents([]));

    if (!workflowId) {
      fetch("/api/workflows")
        .then((r) => r.json())
        .then((list) => setWorkflows(Array.isArray(list) ? list : []))
        .catch(() => setWorkflows([]));
    }
  }, [workflowId]);

  useEffect(() => {
    if (!workflowId || agents.length === 0 || loadedId === workflowId) return;
    fetch(`/api/workflows/${workflowId}`)
      .then((r) => {
        if (!r.ok) throw new Error("Workflow not found");
        return r.json();
      })
      .then((row: SavedWorkflowRow) => {
        const { nodes: loadedNodes, edges: loadedEdges } = parseWorkflowIntoNodesEdges(row, agents);
        setNodes(loadedNodes);
        setEdges(loadedEdges);
        setInitialPrompt(row.initialPrompt || "");
        setWorkflowName(row.name || "Untitled workflow");
        setLoadedId(workflowId);
      })
      .catch(() => {
        setResult({
          outputs: {},
          order: [],
          errors: { "[load]": "Failed to load workflow." },
          costs: {},
          totalCost: 0,
        });
      });
  }, [workflowId, agents, loadedId, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const addAgentNode = useCallback(
    (agentId: string) => {
      const agent = agents.find((a) => a.id === agentId);
      const name = agent?.name ?? agentId.slice(0, 8);
      const priceLabel = agent ? agentPriceLabel(agent) : "—";
      const id = `node-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setNodes((nds) =>
        nds.concat({
          id,
          type: "agent",
          position: { x: 250 + nds.length * 30, y: 100 + (nds.length % 4) * 120 },
          data: { agentId, agentName: name, initialPrompt: "", priceLabel },
        })
      );
    },
    [agents, setNodes]
  );

  const selectedNodeId = nodes.find((n) => n.selected)?.id ?? null;
  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const updateSelectedNodePrompt = useCallback(
    (prompt: string) => {
      if (!selectedNodeId) return;
      setNodes((nds) =>
        nds.map((n) =>
          n.id === selectedNodeId ? { ...n, data: { ...n.data, initialPrompt: prompt } } : n
        )
      );
    },
    [selectedNodeId, setNodes]
  );

  const runGraph = useCallback(async () => {
    const nodeList = nodes.filter((n) => n.type === "agent" && n.data?.agentId) as Node<AgentNodeData>[];
    if (nodeList.length === 0) {
      setResult({
        outputs: {},
        order: [],
        errors: { "[form]": "Add at least one agent node." },
        costs: {},
        totalCost: 0,
      });
      return;
    }
    setRunning(true);
    setResult(null);
    const nodePrompts: Record<string, string> = {};
    nodeList.forEach((n) => {
      const p = n.data?.initialPrompt?.trim();
      if (p) nodePrompts[n.id] = p;
    });
    try {
      const res = await fetch("/api/workflow/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodes: nodeList.map((n) => ({ id: n.id, agentId: n.data.agentId })),
          edges: edges.map((e) => ({ source: e.source, target: e.target })),
          initialPrompt: initialPrompt || "(No prompt provided)",
          nodePrompts: Object.keys(nodePrompts).length ? nodePrompts : undefined,
          consumerId: "workflow-ui",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Run failed");
      setResult({
        outputs: data.outputs ?? {},
        order: data.order ?? [],
        errors: data.errors ?? {},
        costs: data.costs ?? {},
        totalCost: typeof data.totalCost === "number" ? data.totalCost : 0,
      });
    } catch (e) {
      setResult({
        outputs: {},
        order: [],
        errors: { "[run]": e instanceof Error ? e.message : "Run failed" },
        costs: {},
        totalCost: 0,
      });
    } finally {
      setRunning(false);
    }
  }, [nodes, edges, initialPrompt]);

  const saveWorkflow = useCallback(async () => {
    const payload = {
      name: workflowName.trim() || "Untitled workflow",
      initialPrompt,
      nodes: (nodes as Node<AgentNodeData>[])
        .filter((n) => n.type === "agent" && n.data?.agentId)
        .map((n) => ({
          id: n.id,
          agentId: n.data.agentId,
          initialPrompt: n.data.initialPrompt || "",
        })),
      edges: edges.map((e) => ({ source: e.source, target: e.target })),
    };
    setSaving(true);
    try {
      if (workflowId) {
        const res = await fetch(`/api/workflows/${workflowId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update workflow");
      } else {
        const res = await fetch("/api/workflows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to save workflow");
        const id = (data as SavedWorkflowRow).id;
        if (id && typeof window !== "undefined") {
          window.location.href = `/workflow/${id}`;
          return;
        }
        setWorkflows((prev) => [data as SavedWorkflowRow, ...prev.filter((x) => x.id !== data.id)]);
        setSelectedWorkflowId((data as SavedWorkflowRow).id);
      }
    } catch (e) {
      setResult({
        outputs: {},
        order: [],
        errors: { "[save]": e instanceof Error ? e.message : "Save failed" },
        costs: {},
        totalCost: 0,
      });
    } finally {
      setSaving(false);
    }
  }, [workflowName, initialPrompt, nodes, edges, workflowId]);

  const loadWorkflow = useCallback(
    (id: string) => {
      const row = workflows.find((w) => w.id === id);
      if (!row) return;
      try {
        const { nodes: loadedNodes, edges: loadedEdges } = parseWorkflowIntoNodesEdges(row, agents);
        setNodes(loadedNodes);
        setEdges(loadedEdges);
        setInitialPrompt(row.initialPrompt || "");
        setWorkflowName(row.name || "Untitled workflow");
      } catch {
        setResult({
          outputs: {},
          order: [],
          errors: { "[load]": "Saved workflow format is invalid." },
          costs: {},
          totalCost: 0,
        });
      }
    },
    [workflows, agents, setNodes, setEdges]
  );

  const deleteSelected = useCallback(() => {
    setNodes((nds) => nds.filter((n) => !n.selected));
    setEdges((eds) => eds.filter((e) => !e.selected));
  }, [setNodes, setEdges]);

  const estimatedCost = useMemo(() => {
    let sum = 0;
    nodes.forEach((n) => {
      if (n.type !== "agent" || !n.data?.agentId) return;
      const agent = agents.find((a) => a.id === n.data.agentId);
      if (!agent?.listing) return;
      const c =
        (agent.listing as { estimatedBaseCost?: number }).estimatedBaseCost ??
        agent.listing.pricePerRequest ??
        0;
      sum += c;
    });
    return sum;
  }, [nodes, agents]);

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4">
          <Link href="/workflow" className="text-term-muted hover:text-term-text">
            ← workflows
          </Link>
          <h1 className="text-2xl font-bold">Agent workflow</h1>
        </div>
      </div>

      <div className="flex gap-4 flex-1 min-h-0">
        <div className="flex flex-col w-72 shrink-0 gap-3">
          <div className="card">
            <h2 className="font-semibold mb-2">Workflow</h2>
            <input
              className="input w-full mb-2"
              placeholder="Workflow name"
              value={workflowName}
              onChange={(e) => setWorkflowName(e.target.value)}
            />
            <div className="flex gap-2 mb-2">
              <button
                type="button"
                className="btn btn-secondary text-sm flex-1"
                onClick={saveWorkflow}
                disabled={saving}
              >
                {saving ? "Saving…" : workflowId ? "Update workflow" : "Save workflow"}
              </button>
            </div>
            {!workflowId && (
              <select
                className="input w-full mb-3"
                value={selectedWorkflowId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedWorkflowId(id);
                  if (id) loadWorkflow(id);
                }}
              >
                <option value="">— Load saved workflow —</option>
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            )}
            <h2 className="font-semibold mb-2">Add agent</h2>
            <select
              className="input w-full"
              value=""
              onChange={(e) => {
                const v = e.target.value;
                if (v) addAgentNode(v);
                e.target.value = "";
              }}
            >
              <option value="">— Select agent —</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <p className="text-term-muted text-xs mt-2">
              Drag nodes to arrange. Connect output (right) to input (left) of another node.
            </p>
          </div>
          <div className="card flex-1 flex flex-col min-h-0">
            <h2 className="font-semibold mb-2">Initial prompt</h2>
            <textarea
              className="input flex-1 min-h-[100px] resize-none"
              placeholder="Default prompt for root nodes (no incoming edges). Override per node below."
              value={initialPrompt}
              onChange={(e) => setInitialPrompt(e.target.value)}
            />
          </div>
          {selectedNode && (
            <div className="card">
              <h2 className="font-semibold mb-2">Prompt for this node</h2>
              <p className="text-term-muted text-xs mb-1">
                Override for &quot;{selectedNode.data?.agentName ?? selectedNode.id}&quot; (used if this node is a root).
              </p>
              <textarea
                className="input min-h-[60px] resize-none text-sm"
                placeholder="Leave empty to use the default initial prompt above."
                value={selectedNode.data?.initialPrompt ?? ""}
                onChange={(e) => updateSelectedNodePrompt(e.target.value)}
              />
            </div>
          )}
          <div className="card py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-term-muted text-sm">Estimated cost (before run)</span>
              <span className="text-term-green font-semibold">
                ${estimatedCost.toFixed(4)} USD
              </span>
            </div>
            <p className="text-term-muted text-xs mt-1">
              Sum of each agent&apos;s run estimate; actual cost may vary with usage.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-primary flex-1"
              onClick={runGraph}
              disabled={running || nodes.length === 0}
            >
              {running ? "Running…" : "Run workflow"}
            </button>
            <button type="button" className="btn btn-secondary" onClick={deleteSelected}>
              Delete selected
            </button>
            {running && (
              <p className="text-term-muted text-xs">Running workflow… Total cost will appear in the result panel.</p>
            )}
          </div>
        </div>

        <div className="flex-1 rounded-lg border border-term-border bg-term-surface overflow-hidden">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            className="bg-term-bg"
          >
            <Background color="var(--term-border)" gap={16} />
            <Controls className="!bg-term-pane !border-term-border !rounded" />
          </ReactFlow>
        </div>

        {result && (
          <div className="w-96 shrink-0 overflow-auto card">
            <h2 className="font-semibold mb-2">Run result</h2>
            <div className="text-term-green font-semibold mb-2">
              Total cost: ${(result.totalCost ?? 0).toFixed(4)} USD
            </div>
            {Object.keys(result.errors).length > 0 && (
              <div className="text-term-red text-sm mb-2">
                {Object.entries(result.errors).map(([k, v]) => (
                  <div key={k}>{k}: {v}</div>
                ))}
              </div>
            )}
            <div className="text-term-muted text-xs mb-2">Order: {result.order.join(" → ")}</div>
            <div className="space-y-3 text-sm">
              {result.order.map((nodeId) => (
                <div key={nodeId} className="border border-term-border rounded p-2">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-mono text-term-cyan text-xs">{nodeId}</span>
                    {result.costs != null && result.costs[nodeId] != null && (
                      <span className="text-term-green text-xs">${result.costs[nodeId].toFixed(4)}</span>
                    )}
                  </div>
                  <pre className="whitespace-pre-wrap break-words text-term-text text-xs max-h-32 overflow-auto">
                    {result.outputs[nodeId] ?? "(no output)"}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WorkflowEditor({ workflowId }: { workflowId?: string }) {
  return (
    <ReactFlowProvider>
      <GraphEditorInner workflowId={workflowId} />
    </ReactFlowProvider>
  );
}
