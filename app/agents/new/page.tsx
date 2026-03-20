"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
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
  MarkerType,
  BackgroundVariant,
} from "reactflow";
import "reactflow/dist/style.css";
import {
  DEFAULT_AGENT_CONFIG,
  mergeConfig,
  type AgentConfig,
  LLM_PROVIDER_OPTIONS,
} from "@/lib/agent-config";

/* ─────────────────────────────────────────────────────────────────────────────
   PALETTE DEFINITION
──────────────────────────────────────────────────────────────────────────── */

type PaletteCategory = {
  id: string;
  label: string;
  color: string;
  dimColor: string;
  items: PaletteItem[];
};

type PaletteItem = {
  id: string;
  label: string;
  icon: string;
  hint: string;
};

const PALETTE: PaletteCategory[] = [
  {
    id: "identity",
    label: "Identity",
    color: "#a78bfa",
    dimColor: "rgba(167,139,250,0.12)",
    items: [
      { id: "persona", label: "Persona", icon: "🎭", hint: "Role, personality & system instructions" },
      { id: "objective", label: "Objective", icon: "🎯", hint: "Primary goal and success criteria" },
      { id: "output", label: "Expected Output", icon: "📤", hint: "Output format and schema" },
    ],
  },
  {
    id: "brain",
    label: "Brain",
    color: "#60a5fa",
    dimColor: "rgba(96,165,250,0.12)",
    items: [
      { id: "model", label: "Model", icon: "⚡", hint: "LLM provider, model ID, temperature" },
      { id: "reasoning", label: "Reasoning", icon: "🌲", hint: "Planning strategy and depth" },
      { id: "memory", label: "Memory", icon: "💾", hint: "Short-term, long-term, or RAG" },
      { id: "retrieval", label: "Retrieval", icon: "🔍", hint: "Vector store and embeddings" },
    ],
  },
  {
    id: "capabilities",
    label: "Capabilities",
    color: "#4ade80",
    dimColor: "rgba(74,222,128,0.12)",
    items: [
      { id: "web_search", label: "Web Search", icon: "🌐", hint: "Search the internet" },
      { id: "email", label: "Email", icon: "📧", hint: "Send and read emails" },
      { id: "database", label: "Database", icon: "🗄️", hint: "Read / write database" },
      { id: "code", label: "Code Execution", icon: "💻", hint: "Sandboxed code runner" },
      { id: "browser", label: "Browser", icon: "🌍", hint: "Web scraping and automation" },
      { id: "webhooks", label: "Webhooks", icon: "🔗", hint: "Outgoing HTTP callbacks" },
      { id: "external_api", label: "External APIs", icon: "🔌", hint: "Custom API integrations" },
    ],
  },
  {
    id: "governance",
    label: "Governance",
    color: "#fbbf24",
    dimColor: "rgba(251,191,36,0.12)",
    items: [
      { id: "spend", label: "Spend Limits", icon: "💰", hint: "Budget and cost controls" },
      { id: "runtime", label: "Runtime Limits", icon: "⏱️", hint: "Max steps and execution time" },
      { id: "approval", label: "Approval Gates", icon: "✅", hint: "Human-in-the-loop review" },
      { id: "triggers", label: "Triggers", icon: "🚀", hint: "Who and what can run this agent" },
      { id: "logging", label: "Logging", icon: "📋", hint: "Audit trail and retention" },
    ],
  },
];

const CATEGORY_META: Record<string, PaletteCategory> = {};
PALETTE.forEach((cat) => {
  cat.items.forEach((item) => { CATEGORY_META[item.id] = cat; });
});

/* ─────────────────────────────────────────────────────────────────────────────
   NODE DATA TYPES
──────────────────────────────────────────────────────────────────────────── */

type AgentNodeData = { label: string; configured: boolean };
type BlockNodeData  = {
  itemId: string;
  label: string;
  icon: string;
  categoryColor: string;
  categoryDim: string;
  configured: boolean;
};

/* ─────────────────────────────────────────────────────────────────────────────
   CENTER AGENT NODE
──────────────────────────────────────────────────────────────────────────── */

function AgentCenterNode({ data, selected }: NodeProps<AgentNodeData>) {
  return (
    <div
      style={{
        width: 128,
        height: 128,
        borderRadius: "50%",
        background: "linear-gradient(135deg, #7c5cff 0%, #5b9aff 100%)",
        boxShadow: selected
          ? "0 0 0 3px #a78bfa, 0 0 40px rgba(124,92,255,0.6), 0 0 80px rgba(124,92,255,0.3)"
          : "0 0 0 1px rgba(255,255,255,0.15), 0 0 32px rgba(124,92,255,0.4), 0 0 64px rgba(124,92,255,0.2)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transition: "box-shadow 0.25s ease",
        userSelect: "none",
      }}
    >
      <Handle type="source" position={Position.Top}    id="top"    style={{ opacity: 0, top: "50%",    left: "50%" }} />
      <Handle type="source" position={Position.Right}  id="right"  style={{ opacity: 0, top: "50%",    right: "50%" }} />
      <Handle type="source" position={Position.Bottom} id="bottom" style={{ opacity: 0, bottom: "50%", left: "50%" }} />
      <Handle type="source" position={Position.Left}   id="left"   style={{ opacity: 0, top: "50%",    left: "50%" }} />
      <div style={{ fontSize: 32, lineHeight: 1 }}>⚡</div>
      <div style={{ color: "#fff", fontWeight: 700, fontSize: 13, marginTop: 6, letterSpacing: "-0.02em" }}>
        {data.label || "Agent"}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   BLOCK NODE (capability / config block)
──────────────────────────────────────────────────────────────────────────── */

function BlockNode({ data, selected }: NodeProps<BlockNodeData>) {
  return (
    <div
      style={{
        minWidth: 130,
        padding: "10px 14px",
        borderRadius: 14,
        background: data.categoryDim,
        border: `1.5px solid ${selected ? data.categoryColor : "rgba(255,255,255,0.08)"}`,
        boxShadow: selected
          ? `0 0 0 2px ${data.categoryColor}55, 0 0 20px ${data.categoryColor}33`
          : "0 4px 16px rgba(0,0,0,0.3)",
        transition: "border-color 0.15s, box-shadow 0.2s",
        cursor: "pointer",
        userSelect: "none",
      }}
    >
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 18, lineHeight: 1 }}>{data.icon}</span>
        <span style={{ color: "#f0f0fa", fontWeight: 600, fontSize: 12.5, letterSpacing: "-0.01em" }}>
          {data.label}
        </span>
      </div>
      <div style={{ marginTop: 4, display: "flex", alignItems: "center", gap: 4 }}>
        <span
          style={{
            width: 6, height: 6, borderRadius: "50%",
            background: data.configured ? "#4ade80" : "rgba(255,255,255,0.25)",
            boxShadow: data.configured ? "0 0 6px #4ade80" : "none",
          }}
        />
        <span style={{ fontSize: 10, color: data.configured ? "#4ade80" : "rgba(255,255,255,0.35)" }}>
          {data.configured ? "configured" : "click to configure"}
        </span>
      </div>
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}

const NODE_TYPES = { agentCenter: AgentCenterNode, block: BlockNode };

/* ─────────────────────────────────────────────────────────────────────────────
   POSITION HELPERS — arrange blocks in orbit around center
──────────────────────────────────────────────────────────────────────────── */

const CENTER = { x: 440, y: 240 };
const RADIUS = 230;

function getOrbitPosition(index: number, total: number) {
  const angle = (index / Math.max(total, 1)) * 2 * Math.PI - Math.PI / 2;
  return {
    x: CENTER.x + RADIUS * Math.cos(angle) - 65,
    y: CENTER.y + RADIUS * Math.sin(angle) - 30,
  };
}

/* ─────────────────────────────────────────────────────────────────────────────
   INSPECTOR PANEL — right-side config forms
──────────────────────────────────────────────────────────────────────────── */

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label style={{ display: "block", fontSize: 11, fontWeight: 600, textTransform: "uppercase",
      letterSpacing: "0.06em", color: "var(--text-muted)", marginBottom: 6 }}>
      {children}
    </label>
  );
}

function Field({ children }: { children: React.ReactNode }) {
  return <div style={{ marginBottom: 16 }}>{children}</div>;
}

function InspectorInput({
  value, onChange, placeholder, type = "text",
}: { value: string | number; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <input
      type={type}
      className="input"
      style={{ fontSize: 13 }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
    />
  );
}

function InspectorTextarea({
  value, onChange, placeholder, rows = 3,
}: { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <textarea
      className="input"
      style={{ fontSize: 13, resize: "vertical", minHeight: rows * 24 + 24 }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
    />
  );
}

function InspectorSelect({
  value, onChange, options,
}: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select className="input" style={{ fontSize: 13 }} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", marginBottom: 12 }}>
      <div
        onClick={() => onChange(!checked)}
        style={{
          width: 36, height: 20, borderRadius: 10,
          background: checked ? "var(--purple)" : "var(--bg-pane)",
          border: "1px solid rgba(255,255,255,0.1)",
          position: "relative", transition: "background 0.2s", flexShrink: 0,
        }}
      >
        <div style={{
          position: "absolute", top: 2, left: checked ? 18 : 2,
          width: 14, height: 14, borderRadius: "50%",
          background: "#fff", transition: "left 0.2s",
          boxShadow: "0 1px 3px rgba(0,0,0,0.3)",
        }} />
      </div>
      <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>{label}</span>
    </label>
  );
}

function SectionHeading({ color, icon, label }: { color: string; icon: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
      <span style={{
        width: 28, height: 28, borderRadius: 8, display: "flex", alignItems: "center",
        justifyContent: "center", fontSize: 14,
        background: color + "20", border: `1px solid ${color}40`,
      }}>{icon}</span>
      <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{label}</span>
    </div>
  );
}

function InspectorPanel({
  selectedNodeId,
  nodes,
  agentName,
  agentDescription,
  setAgentName,
  setAgentDescription,
  config,
  updateConfig,
  markConfigured,
}: {
  selectedNodeId: string | null;
  nodes: Node[];
  agentName: string;
  agentDescription: string;
  setAgentName: (v: string) => void;
  setAgentDescription: (v: string) => void;
  config: AgentConfig;
  updateConfig: (p: Partial<AgentConfig>) => void;
  markConfigured: (nodeId: string) => void;
}) {
  const selectedNode = nodes.find((n) => n.id === selectedNodeId);
  const itemId: string | null = selectedNode?.type === "block" ? (selectedNode.data as BlockNodeData).itemId : null;
  const cat = itemId ? CATEGORY_META[itemId] : null;

  // mark as configured on any field change
  useEffect(() => {
    if (selectedNodeId && itemId) markConfigured(selectedNodeId);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const panelStyle: React.CSSProperties = {
    width: 300,
    flexShrink: 0,
    background: "var(--bg-elevated)",
    borderLeft: "1px solid var(--border)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
  };

  const scrollStyle: React.CSSProperties = {
    flex: 1,
    overflowY: "auto",
    padding: "20px 16px",
  };

  // ── DEFAULT: show agent identity form ────────────────────────────────────
  if (!itemId) {
    return (
      <div style={panelStyle}>
        <div style={{ padding: "16px", borderBottom: "1px solid var(--border)" }}>
          <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)" }}>
            Inspector
          </div>
        </div>
        <div style={scrollStyle}>
          <SectionHeading color="#a78bfa" icon="🪪" label="Agent Identity" />
          <Field>
            <Label>Name</Label>
            <InspectorInput value={agentName} onChange={setAgentName} placeholder="e.g. Sales Qualifier" />
          </Field>
          <Field>
            <Label>Description</Label>
            <InspectorTextarea value={agentDescription} onChange={setAgentDescription} placeholder="What does this agent do?" rows={3} />
          </Field>
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 16, marginTop: 4 }}>
            <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.6 }}>
              Click a block on the canvas or a palette item to configure it. Connect blocks to the agent by dragging from a handle.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const formStyle: React.CSSProperties = { ...panelStyle };

  return (
    <div style={formStyle}>
      <div style={{ padding: "16px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          width: 24, height: 24, borderRadius: 6, display: "flex", alignItems: "center",
          justifyContent: "center", fontSize: 13,
          background: cat ? cat.color + "20" : "#fff1",
          border: `1px solid ${cat ? cat.color + "40" : "transparent"}`,
        }}>
          {selectedNode?.type === "block" ? (selectedNode.data as BlockNodeData).icon : "⚙️"}
        </span>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>
            {selectedNode?.type === "block" ? (selectedNode.data as BlockNodeData).label : ""}
          </div>
          <div style={{ fontSize: 10, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.06em" }}>
            {cat?.label}
          </div>
        </div>
      </div>
      <div style={scrollStyle}>
        {/* ── IDENTITY ─────────────────────────────────────────────────────── */}
        {itemId === "persona" && (
          <>
            <Field>
              <Label>Role / Persona</Label>
              <InspectorInput value={config.goal.role} onChange={(v) => updateConfig({ goal: { ...config.goal, role: v } })} placeholder="e.g. Senior sales analyst" />
            </Field>
            <Field>
              <Label>System Prompt / Instructions</Label>
              <InspectorTextarea rows={5} value={config.prompts?.systemPrompt ?? ""} onChange={(v) => updateConfig({ prompts: { ...config.prompts!, systemPrompt: v } })} placeholder="You are a helpful assistant that..." />
            </Field>
          </>
        )}
        {itemId === "objective" && (
          <>
            <Field>
              <Label>Primary Objective</Label>
              <InspectorTextarea value={config.goal.objective} onChange={(v) => updateConfig({ goal: { ...config.goal, objective: v } })} placeholder="Qualify inbound leads and book calls for the sales team" rows={3} />
            </Field>
            <Field>
              <Label>Success Criteria (one per line)</Label>
              <InspectorTextarea rows={4} value={config.goal.successCriteria.join("\n")} onChange={(v) => updateConfig({ goal: { ...config.goal, successCriteria: v.split("\n").filter(Boolean) } })} placeholder="Lead score calculated&#10;Email sent to rep&#10;CRM updated" />
            </Field>
            <Field>
              <Label>Stop Conditions (one per line)</Label>
              <InspectorTextarea rows={3} value={config.goal.stopConditions.join("\n")} onChange={(v) => updateConfig({ goal: { ...config.goal, stopConditions: v.split("\n").filter(Boolean) } })} placeholder="Max retries hit&#10;Budget exceeded" />
            </Field>
          </>
        )}
        {itemId === "output" && (
          <>
            <Field>
              <Label>Output Format</Label>
              <InspectorInput value={config.goal.outputFormat} onChange={(v) => updateConfig({ goal: { ...config.goal, outputFormat: v } })} placeholder="JSON, Markdown, plain text…" />
            </Field>
            <Field>
              <Label>Output Schema / Template</Label>
              <InspectorTextarea rows={5} value={config.prompts?.outputTemplate ?? ""} onChange={(v) => updateConfig({ prompts: { ...config.prompts!, outputTemplate: v } })} placeholder={`{\n  "score": number,\n  "reason": string\n}`} />
            </Field>
          </>
        )}

        {/* ── BRAIN ─────────────────────────────────────────────────────────── */}
        {itemId === "model" && (
          <>
            <Field>
              <Label>Provider</Label>
              <InspectorSelect
                value={config.model.provider}
                onChange={(v) => updateConfig({ model: { ...config.model, provider: v as AgentConfig["model"]["provider"] } })}
                options={LLM_PROVIDER_OPTIONS}
              />
            </Field>
            <Field>
              <Label>Model ID</Label>
              <InspectorInput value={config.model.modelId} onChange={(v) => updateConfig({ model: { ...config.model, modelId: v } })} placeholder="gpt-4o, claude-3-5-sonnet…" />
            </Field>
            <Field>
              <Label>Temperature (0–2)</Label>
              <InspectorInput type="number" value={config.model.temperature} onChange={(v) => updateConfig({ model: { ...config.model, temperature: parseFloat(v) || 0.7 } })} />
            </Field>
            <Field>
              <Label>Max Output Tokens</Label>
              <InspectorInput type="number" value={config.model.maxOutputTokens} onChange={(v) => updateConfig({ model: { ...config.model, maxOutputTokens: parseInt(v) || 4096 } })} />
            </Field>
            {(config.model.provider === "openai_compatible" || config.model.provider === "runpod" || config.model.provider === "ollama") && (
              <Field>
                <Label>API Base URL</Label>
                <InspectorInput value={config.model.apiBaseUrl ?? ""} onChange={(v) => updateConfig({ model: { ...config.model, apiBaseUrl: v || null } })} placeholder="https://api.example.com/v1" />
              </Field>
            )}
          </>
        )}
        {itemId === "reasoning" && (
          <>
            <Field>
              <Label>Planning Strategy</Label>
              <InspectorSelect
                value={config.planning.strategy}
                onChange={(v) => updateConfig({ planning: { ...config.planning, strategy: v as AgentConfig["planning"]["strategy"] } })}
                options={[
                  { value: "reactive", label: "Reactive — respond directly" },
                  { value: "step_plan", label: "Step plan — plan then act" },
                  { value: "tree_of_thought", label: "Tree of Thought — deep reasoning" },
                ]}
              />
            </Field>
            <Field>
              <Label>Execution Mode</Label>
              <InspectorSelect
                value={config.planning.executionMode}
                onChange={(v) => updateConfig({ planning: { ...config.planning, executionMode: v as AgentConfig["planning"]["executionMode"] } })}
                options={[
                  { value: "sequential", label: "Sequential" },
                  { value: "parallel", label: "Parallel" },
                  { value: "hybrid", label: "Hybrid" },
                ]}
              />
            </Field>
            <Field>
              <Label>Max Steps</Label>
              <InspectorInput type="number" value={config.planning.maxSteps} onChange={(v) => updateConfig({ planning: { ...config.planning, maxSteps: parseInt(v) || 10 } })} />
            </Field>
            <Toggle checked={config.planning.reflectionEnabled} onChange={(v) => updateConfig({ planning: { ...config.planning, reflectionEnabled: v } })} label="Reflection enabled" />
            <Toggle checked={config.planning.selfCritiqueEnabled} onChange={(v) => updateConfig({ planning: { ...config.planning, selfCritiqueEnabled: v } })} label="Self-critique after each step" />
          </>
        )}
        {itemId === "memory" && (
          <>
            <Field>
              <Label>Memory Mode</Label>
              <InspectorSelect
                value={config.memory.mode}
                onChange={(v) => updateConfig({ memory: { ...config.memory, mode: v as AgentConfig["memory"]["mode"] } })}
                options={[
                  { value: "none", label: "None — stateless" },
                  { value: "short_term", label: "Short-term — within run" },
                  { value: "long_term", label: "Long-term — persisted DB" },
                  { value: "rag", label: "RAG — retrieval-augmented" },
                ]}
              />
            </Field>
            {config.memory.mode !== "none" && (
              <>
                <Field>
                  <Label>Max History Turns</Label>
                  <InspectorInput type="number" value={config.memory.maxHistoryTurns} onChange={(v) => updateConfig({ memory: { ...config.memory, maxHistoryTurns: parseInt(v) || 20 } })} />
                </Field>
                <Toggle checked={config.memory.summarizeOldMessages} onChange={(v) => updateConfig({ memory: { ...config.memory, summarizeOldMessages: v } })} label="Summarize old messages" />
              </>
            )}
          </>
        )}
        {itemId === "retrieval" && (
          <>
            <Toggle checked={config.knowledge.vectorStoreEnabled} onChange={(v) => updateConfig({ knowledge: { ...config.knowledge, vectorStoreEnabled: v } })} label="Enable vector store (RAG)" />
            {config.knowledge.vectorStoreEnabled && (
              <>
                <Field>
                  <Label>Vector Store Provider</Label>
                  <InspectorInput value={config.knowledge.vectorStoreProvider} onChange={(v) => updateConfig({ knowledge: { ...config.knowledge, vectorStoreProvider: v } })} placeholder="pinecone, weaviate, qdrant…" />
                </Field>
                <Field>
                  <Label>Embedding Model</Label>
                  <InspectorInput value={config.knowledge.embeddingModel} onChange={(v) => updateConfig({ knowledge: { ...config.knowledge, embeddingModel: v } })} placeholder="text-embedding-3-small" />
                </Field>
                <Field>
                  <Label>Top-K Results</Label>
                  <InspectorInput type="number" value={config.knowledge.retrievalTopK} onChange={(v) => updateConfig({ knowledge: { ...config.knowledge, retrievalTopK: parseInt(v) || 5 } })} />
                </Field>
                <Field>
                  <Label>Chunk Size (tokens)</Label>
                  <InspectorInput type="number" value={config.knowledge.chunkSize} onChange={(v) => updateConfig({ knowledge: { ...config.knowledge, chunkSize: parseInt(v) || 512 } })} />
                </Field>
              </>
            )}
          </>
        )}

        {/* ── CAPABILITIES ──────────────────────────────────────────────────── */}
        {itemId === "web_search" && (
          <>
            <Toggle
              checked={config.tools.enabledTypes.includes("api")}
              onChange={(v) => {
                const next = v
                  ? [...config.tools.enabledTypes, "api"]
                  : config.tools.enabledTypes.filter((t) => t !== "api");
                updateConfig({ tools: { ...config.tools, enabledTypes: next } });
              }}
              label="Enable web search tool"
            />
            <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 8, lineHeight: 1.6 }}>
              Allows the agent to perform live web searches via a search API during runs.
            </p>
          </>
        )}
        {itemId === "email" && (
          <>
            <Toggle
              checked={config.tools.enabledTypes.includes("email")}
              onChange={(v) => {
                const types = v
                  ? Array.from(new Set([...config.tools.enabledTypes, "email"]))
                  : config.tools.enabledTypes.filter((t) => t !== "email");
                updateConfig({ tools: { ...config.tools, enabledTypes: types } });
              }}
              label="Enable email tool"
            />
            {config.tools.enabledTypes.includes("email") && (
              <>
                <Field>
                  <Label>Max Emails per Day</Label>
                  <InspectorInput type="number" value={config.security?.maxEmailsPerDay ?? 10} onChange={(v) => updateConfig({ security: { ...config.security!, maxEmailsPerDay: parseInt(v) || 10 } })} />
                </Field>
                <Toggle
                  checked={config.tools.approvalRequiredFor.includes("email")}
                  onChange={(v) => {
                    const next = v
                      ? Array.from(new Set([...config.tools.approvalRequiredFor, "email"]))
                      : config.tools.approvalRequiredFor.filter((x) => x !== "email");
                    updateConfig({ tools: { ...config.tools, approvalRequiredFor: next } });
                  }}
                  label="Require approval before sending"
                />
              </>
            )}
          </>
        )}
        {itemId === "database" && (
          <>
            <Field>
              <Label>Database Access Level</Label>
              <InspectorSelect
                value={config.tools.databaseAccess}
                onChange={(v) => updateConfig({ tools: { ...config.tools, databaseAccess: v as AgentConfig["tools"]["databaseAccess"] } })}
                options={[
                  { value: "none", label: "None" },
                  { value: "read", label: "Read only" },
                  { value: "write", label: "Read & Write" },
                ]}
              />
            </Field>
            <Toggle
              checked={config.tools.approvalRequiredFor.includes("database")}
              onChange={(v) => {
                const next = v
                  ? Array.from(new Set([...config.tools.approvalRequiredFor, "database"]))
                  : config.tools.approvalRequiredFor.filter((x) => x !== "database");
                updateConfig({ tools: { ...config.tools, approvalRequiredFor: next } });
              }}
              label="Require approval for writes"
            />
          </>
        )}
        {itemId === "code" && (
          <>
            <Field>
              <Label>Execution Mode</Label>
              <InspectorSelect
                value={config.tools.codeExecutionMode}
                onChange={(v) => updateConfig({ tools: { ...config.tools, codeExecutionMode: v as AgentConfig["tools"]["codeExecutionMode"] } })}
                options={[
                  { value: "off", label: "Off" },
                  { value: "sandboxed", label: "Sandboxed — safe" },
                  { value: "trusted", label: "Trusted — full access" },
                ]}
              />
            </Field>
            <Field>
              <Label>Max Tool Calls per Run</Label>
              <InspectorInput type="number" value={config.tools.maxToolCallsPerRun} onChange={(v) => updateConfig({ tools: { ...config.tools, maxToolCallsPerRun: parseInt(v) || 20 } })} />
            </Field>
          </>
        )}
        {itemId === "browser" && (
          <>
            <Field>
              <Label>Browser Mode</Label>
              <InspectorSelect
                value={config.tools.browserMode}
                onChange={(v) => updateConfig({ tools: { ...config.tools, browserMode: v as AgentConfig["tools"]["browserMode"] } })}
                options={[
                  { value: "disabled", label: "Disabled" },
                  { value: "read_only", label: "Read only — scraping" },
                  { value: "interactive", label: "Interactive — full automation" },
                ]}
              />
            </Field>
          </>
        )}
        {itemId === "webhooks" && (
          <>
            <Toggle
              checked={config.tools.enabledTypes.includes("webhook")}
              onChange={(v) => {
                const next = v
                  ? Array.from(new Set([...config.tools.enabledTypes, "webhook"]))
                  : config.tools.enabledTypes.filter((t) => t !== "webhook");
                updateConfig({ tools: { ...config.tools, enabledTypes: next } });
              }}
              label="Enable outgoing webhooks"
            />
            <Toggle
              checked={config.deployment?.emitWebhookOnCompletion ?? false}
              onChange={(v) => updateConfig({ deployment: { ...config.deployment!, emitWebhookOnCompletion: v } })}
              label="Emit webhook on run completion"
            />
          </>
        )}
        {itemId === "external_api" && (
          <>
            <Toggle
              checked={config.tools.enabledTypes.includes("api")}
              onChange={(v) => {
                const next = v
                  ? Array.from(new Set([...config.tools.enabledTypes, "api"]))
                  : config.tools.enabledTypes.filter((t) => t !== "api");
                updateConfig({ tools: { ...config.tools, enabledTypes: next } });
              }}
              label="Enable external API calls"
            />
            <Field>
              <Label>Selected Tool IDs (comma-separated)</Label>
              <InspectorTextarea rows={3} value={config.tools.selectedTools.join(", ")} onChange={(v) => updateConfig({ tools: { ...config.tools, selectedTools: v.split(",").map((s) => s.trim()).filter(Boolean) } })} placeholder="weather-api, stripe-api, slack…" />
            </Field>
          </>
        )}

        {/* ── GOVERNANCE ────────────────────────────────────────────────────── */}
        {itemId === "spend" && (
          <>
            <Field>
              <Label>Max USD per Run</Label>
              <InspectorInput type="number" value={config.costControl.maxUsdPerRun} onChange={(v) => updateConfig({ costControl: { ...config.costControl, maxUsdPerRun: parseFloat(v) || 1 } })} />
            </Field>
            <Field>
              <Label>Max USD per Day</Label>
              <InspectorInput type="number" value={config.costControl.maxUsdPerDay} onChange={(v) => updateConfig({ costControl: { ...config.costControl, maxUsdPerDay: parseFloat(v) || 10 } })} />
            </Field>
            <Toggle checked={config.costControl.stopWhenBudgetHit} onChange={(v) => updateConfig({ costControl: { ...config.costControl, stopWhenBudgetHit: v } })} label="Stop immediately when budget hit" />
            <Field>
              <Label>Preferred Model Tier</Label>
              <InspectorSelect
                value={config.costControl.preferredModelTier}
                onChange={(v) => updateConfig({ costControl: { ...config.costControl, preferredModelTier: v as AgentConfig["costControl"]["preferredModelTier"] } })}
                options={[
                  { value: "cheap", label: "Cheap — minimize cost" },
                  { value: "balanced", label: "Balanced" },
                  { value: "premium", label: "Premium — best quality" },
                ]}
              />
            </Field>
          </>
        )}
        {itemId === "runtime" && (
          <>
            <Field>
              <Label>Max Tokens per Run</Label>
              <InspectorInput type="number" value={config.costControl.maxTokensPerRun} onChange={(v) => updateConfig({ costControl: { ...config.costControl, maxTokensPerRun: parseInt(v) || 8000 } })} />
            </Field>
            <Field>
              <Label>Max Steps (planning)</Label>
              <InspectorInput type="number" value={config.planning.maxSteps} onChange={(v) => updateConfig({ planning: { ...config.planning, maxSteps: parseInt(v) || 10 } })} />
            </Field>
            <Field>
              <Label>Retries on Failure</Label>
              <InspectorInput type="number" value={config.reliability.retries} onChange={(v) => updateConfig({ reliability: { ...config.reliability, retries: parseInt(v) || 2 } })} />
            </Field>
            <Toggle checked={config.reliability.autoRecovery} onChange={(v) => updateConfig({ reliability: { ...config.reliability, autoRecovery: v } })} label="Auto-recover on failure" />
          </>
        )}
        {itemId === "approval" && (
          <>
            <Toggle checked={config.reliability.requireHumanApproval} onChange={(v) => updateConfig({ reliability: { ...config.reliability, requireHumanApproval: v } })} label="Require human approval before acting" />
            <Field>
              <Label>Approval Required For (comma-separated actions)</Label>
              <InspectorTextarea rows={3} value={config.tools.approvalRequiredFor.join(", ")} onChange={(v) => updateConfig({ tools: { ...config.tools, approvalRequiredFor: v.split(",").map((s) => s.trim()).filter(Boolean) } })} placeholder="email, database_write, webhook…" />
            </Field>
            <Field>
              <Label>Validation Mode</Label>
              <InspectorSelect
                value={config.reliability.validationMode}
                onChange={(v) => updateConfig({ reliability: { ...config.reliability, validationMode: v as AgentConfig["reliability"]["validationMode"] } })}
                options={[
                  { value: "none", label: "None" },
                  { value: "schema", label: "Schema validation" },
                  { value: "self_check", label: "Self-check" },
                  { value: "human_review", label: "Human review" },
                ]}
              />
            </Field>
          </>
        )}
        {itemId === "triggers" && (
          <>
            <Field>
              <Label>Who Can Trigger This Agent</Label>
              <InspectorSelect
                value={config.security.callerPolicy}
                onChange={(v) =>
                  updateConfig({
                    security: {
                      ...config.security,
                      callerPolicy: v as AgentConfig["security"]["callerPolicy"],
                    },
                  })
                }
                options={[
                  { value: "public", label: "Public — anyone" },
                  { value: "allowlist", label: "Allowlist — specific callers only" },
                  { value: "require_api_key", label: "API key required" },
                ]}
              />
            </Field>
            <Toggle checked={config.collaboration.enabled} onChange={(v) => updateConfig({ collaboration: { ...config.collaboration, enabled: v } })} label="Other agents can trigger this agent" />
            <Field>
              <Label>Run Mode</Label>
              <InspectorSelect
                value={config.deployment?.runMode ?? "interactive"}
                onChange={(v) => updateConfig({ deployment: { ...config.deployment!, runMode: v as "background" | "interactive" } })}
                options={[
                  { value: "interactive", label: "Interactive (on-demand)" },
                  { value: "background", label: "Background (scheduled)" },
                ]}
              />
            </Field>
          </>
        )}
        {itemId === "logging" && (
          <>
            <Field>
              <Label>Log Level</Label>
              <InspectorSelect
                value={config.security?.logLevel ?? "info"}
                onChange={(v) => updateConfig({ security: { ...config.security!, logLevel: v as "off" | "info" | "verbose" } })}
                options={[
                  { value: "off", label: "Off" },
                  { value: "info", label: "Info" },
                  { value: "verbose", label: "Verbose" },
                ]}
              />
            </Field>
            <Field>
              <Label>Retention Days</Label>
              <InspectorInput type="number" value={config.security?.retentionDays ?? 30} onChange={(v) => updateConfig({ security: { ...config.security!, retentionDays: parseInt(v) || 30 } })} />
            </Field>
            <Toggle checked={config.security?.auditTrailEnabled ?? true} onChange={(v) => updateConfig({ security: { ...config.security!, auditTrailEnabled: v } })} label="Audit trail enabled" />
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   PALETTE PANEL (left sidebar)
──────────────────────────────────────────────────────────────────────────── */

function PalettePanel({
  addedItemIds,
  onAdd,
}: {
  addedItemIds: Set<string>;
  onAdd: (item: PaletteItem, cat: PaletteCategory) => void;
}) {
  const [open, setOpen] = useState<Record<string, boolean>>({ identity: true, brain: true, capabilities: false, governance: false });

  return (
    <div style={{
      width: 220,
      flexShrink: 0,
      background: "var(--bg-elevated)",
      borderRight: "1px solid var(--border)",
      display: "flex",
      flexDirection: "column",
      overflowY: "auto",
    }}>
      <div style={{ padding: "16px 16px 10px", borderBottom: "1px solid var(--border)" }}>
        <div style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: "var(--text-muted)" }}>
          Blocks
        </div>
        <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.5 }}>
          Click to add to canvas
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "8px 10px 20px" }}>
        {PALETTE.map((cat) => (
          <div key={cat.id} style={{ marginBottom: 4 }}>
            {/* Category header */}
            <button
              onClick={() => setOpen((prev) => ({ ...prev, [cat.id]: !prev[cat.id] }))}
              style={{
                width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                padding: "8px 10px", borderRadius: 8, border: "none", cursor: "pointer",
                background: "transparent", color: "var(--text)", marginBottom: 2,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{
                  width: 8, height: 8, borderRadius: "50%", flexShrink: 0,
                  background: cat.color, boxShadow: `0 0 6px ${cat.color}`,
                }} />
                <span style={{ fontWeight: 700, fontSize: 12, letterSpacing: "-0.01em" }}>{cat.label}</span>
              </div>
              <span style={{ fontSize: 10, color: "var(--text-muted)", transform: open[cat.id] ? "rotate(90deg)" : "none", transition: "transform 0.15s" }}>▶</span>
            </button>

            {open[cat.id] && cat.items.map((item) => {
              const added = addedItemIds.has(item.id);
              return (
                <button
                  key={item.id}
                  title={item.hint}
                  onClick={() => !added && onAdd(item, cat)}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 10,
                    padding: "8px 10px 8px 28px", borderRadius: 8, border: "none",
                    cursor: added ? "default" : "pointer",
                    background: added ? cat.dimColor : "transparent",
                    marginBottom: 2,
                    opacity: added ? 0.7 : 1,
                    transition: "background 0.15s",
                  }}
                  onMouseEnter={(e) => { if (!added) (e.currentTarget.style.background = cat.dimColor); }}
                  onMouseLeave={(e) => { if (!added) (e.currentTarget.style.background = "transparent"); }}
                >
                  <span style={{ fontSize: 15, flexShrink: 0 }}>{item.icon}</span>
                  <div style={{ textAlign: "left", minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: "var(--text)", letterSpacing: "-0.01em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {item.label}
                    </div>
                  </div>
                  {added && (
                    <span style={{ marginLeft: "auto", fontSize: 10, color: cat.color, flexShrink: 0 }}>●</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   MAIN GRAPH EDITOR
──────────────────────────────────────────────────────────────────────────── */

function AgentGraphEditor() {
  const router = useRouter();

  // ── State ──────────────────────────────────────────────────────────────────
  const [agentName, setAgentName] = useState("");
  const [agentDescription, setAgentDescription] = useState("");
  const [config, setConfig] = useState<AgentConfig>(() => ({ ...DEFAULT_AGENT_CONFIG }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateConfig = useCallback((partial: Partial<AgentConfig>) => {
    setConfig((c) => mergeConfig({ ...c, ...partial }));
  }, []);

  // ── ReactFlow ──────────────────────────────────────────────────────────────
  const initialNodes: Node[] = [{
    id: "agent-center",
    type: "agentCenter",
    position: { x: CENTER.x - 64, y: CENTER.y - 64 },
    data: { label: agentName || "Agent", configured: true },
    draggable: false,
    selectable: true,
  }];

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const blockCountRef = useRef(0);

  // Sync agent name into center node
  useEffect(() => {
    setNodes((nds) => nds.map((n) =>
      n.id === "agent-center" ? { ...n, data: { ...n.data, label: agentName || "Agent" } } : n
    ));
  }, [agentName, setNodes]);

  // ── Add block ──────────────────────────────────────────────────────────────
  const addedItemIds = new Set(
    nodes.filter((n) => n.type === "block").map((n) => (n.data as BlockNodeData).itemId)
  );

  const addBlock = useCallback((item: PaletteItem, cat: PaletteCategory) => {
    const idx = blockCountRef.current++;
    const total = nodes.filter((n) => n.type === "block").length + 1;
    const pos = getOrbitPosition(idx, total);

    const nodeId = `block-${item.id}`;
    const newNode: Node<BlockNodeData> = {
      id: nodeId,
      type: "block",
      position: pos,
      data: {
        itemId: item.id,
        label: item.label,
        icon: item.icon,
        categoryColor: cat.color,
        categoryDim: cat.dimColor,
        configured: false,
      },
    };

    const newEdge: Edge = {
      id: `edge-${nodeId}`,
      source: "agent-center",
      target: nodeId,
      type: "smoothstep",
      animated: true,
      style: { stroke: cat.color, strokeWidth: 1.5, opacity: 0.7 },
      markerEnd: { type: MarkerType.ArrowClosed, color: cat.color },
    };

    setNodes((nds) => {
      // Redistribute positions when total changes
      const blocks = nds.filter((n) => n.type === "block");
      const newTotal = blocks.length + 1;
      const redistributed = blocks.map((n, i) => ({
        ...n,
        position: getOrbitPosition(i, newTotal),
      }));
      return [
        ...nds.filter((n) => n.type !== "block"),
        ...redistributed,
        { ...newNode, position: getOrbitPosition(blocks.length, newTotal) },
      ];
    });
    setEdges((eds) => [...eds, newEdge]);
  }, [nodes, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) => addEdge({ ...params, type: "smoothstep", animated: true }, eds)),
    [setEdges]
  );

  // ── Mark node as configured ────────────────────────────────────────────────
  const markConfigured = useCallback((nodeId: string) => {
    setNodes((nds) => nds.map((n) =>
      n.id === nodeId ? { ...n, data: { ...n.data, configured: true } } : n
    ));
  }, [setNodes]);

  // ── Selected node ──────────────────────────────────────────────────────────
  const selectedNodeId = nodes.find((n) => n.selected && n.id !== "agent-center")?.id ?? null;
  const agentSelected = nodes.find((n) => n.selected && n.id === "agent-center");

  // ── Save ───────────────────────────────────────────────────────────────────
  const handleCreate = async () => {
    if (!agentName.trim()) { setError("Agent name is required."); return; }
    setLoading(true);
    setError("");
    try {
      const workflow = JSON.stringify({ steps: [] });
      const systemPrompt =
        config.prompts?.systemPrompt?.trim() ||
        "You are a helpful AI agent. Complete the task safely and clearly.";
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: agentName.trim(),
          description: agentDescription.trim(),
          systemPrompt,
          workflow,
          config,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create agent");
      router.push(`/agents/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create agent");
    } finally {
      setLoading(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ height: "calc(100vh - 68px)", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {/* Top bar */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 20px",
        borderBottom: "1px solid var(--border)",
        background: "var(--bg-elevated)",
        flexShrink: 0,
        gap: 16,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <a href="/agents" style={{ color: "var(--text-muted)", fontSize: 13, textDecoration: "none" }}>← agents</a>
          <span style={{ color: "var(--border)", fontSize: 13 }}>/</span>
          <input
            style={{
              background: "transparent", border: "none", outline: "none",
              color: "var(--text)", fontWeight: 700, fontSize: 18,
              letterSpacing: "-0.03em", minWidth: 180, maxWidth: 320,
            }}
            value={agentName}
            onChange={(e) => setAgentName(e.target.value)}
            placeholder="Untitled agent"
          />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {error && <span style={{ fontSize: 12, color: "var(--red)" }}>{error}</span>}
          <button className="btn btn-secondary" style={{ fontSize: 13 }} onClick={() => router.push("/agents")}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            style={{ fontSize: 13 }}
            onClick={handleCreate}
            disabled={loading}
          >
            {loading ? "Creating…" : "Create Agent"}
          </button>
        </div>
      </div>

      {/* Main 3-column layout */}
      <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
        {/* Left: palette */}
        <PalettePanel addedItemIds={addedItemIds} onAdd={addBlock} />

        {/* Center: canvas */}
        <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
          {/* Hint overlay when empty */}
          {nodes.filter((n) => n.type === "block").length === 0 && (
            <div style={{
              position: "absolute", inset: 0, zIndex: 10,
              display: "flex", alignItems: "center", justifyContent: "center",
              pointerEvents: "none",
            }}>
              <div style={{
                textAlign: "center", padding: "24px 32px", borderRadius: 16,
                background: "rgba(8,8,16,0.8)", border: "1px solid var(--border)",
                backdropFilter: "blur(12px)",
              }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>🧩</div>
                <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text)", marginBottom: 6 }}>Add blocks to your agent</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", maxWidth: 260, lineHeight: 1.6 }}>
                  Click items in the <strong style={{ color: "var(--text-secondary)" }}>Blocks</strong> panel to add capabilities. Configure each one in the Inspector.
                </div>
              </div>
            </div>
          )}

          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={NODE_TYPES}
            fitView
            fitViewOptions={{ padding: 0.3, maxZoom: 1.2 }}
            minZoom={0.4}
            maxZoom={2}
            proOptions={{ hideAttribution: true }}
          >
            <Background
              variant={BackgroundVariant.Dots}
              gap={28}
              size={1}
              color="rgba(255,255,255,0.06)"
            />
            <Controls
              style={{
                background: "var(--bg-elevated)",
                border: "1px solid var(--border)",
                borderRadius: 10,
                boxShadow: "var(--shadow-md)",
              }}
            />
          </ReactFlow>
        </div>

        {/* Right: inspector */}
        <InspectorPanel
          selectedNodeId={agentSelected ? null : selectedNodeId}
          nodes={nodes}
          agentName={agentName}
          agentDescription={agentDescription}
          setAgentName={setAgentName}
          setAgentDescription={setAgentDescription}
          config={config}
          updateConfig={updateConfig}
          markConfigured={markConfigured}
        />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────────
   EXPORT
──────────────────────────────────────────────────────────────────────────── */

export default function NewAgentPage() {
  return (
    <ReactFlowProvider>
      <AgentGraphEditor />
    </ReactFlowProvider>
  );
}
