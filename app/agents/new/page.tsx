"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  DEFAULT_AGENT_CONFIG,
  mergeConfig,
  type AgentConfig,
  PLANNING_STRATEGY_OPTIONS,
  EXECUTION_MODE_OPTIONS,
  VALIDATION_MODE_OPTIONS,
  ADAPTATION_MODE_OPTIONS,
  COORDINATOR_MODE_OPTIONS,
  MODEL_TIER_OPTIONS,
  COLLABORATION_DISCOVERY_MODE_OPTIONS,
  MARKETPLACE_SELECTION_FACTOR_OPTIONS,
  EXTERNAL_AGENT_PROVIDER_OPTIONS,
  type MarketplaceSelectionFactor,
} from "@/lib/agent-config";
import { StepWalletsBudget } from "./step-wallets-budget";
import { StepPricing } from "./step-pricing";
import { StepModel } from "./step-model";
import { StepPrompts } from "./step-prompts";
import { StepEnergy } from "./step-energy";
import { StepMemory } from "./step-memory";
import { StepExecution } from "./step-execution";
import { StepSecurity } from "./step-security";

const DEFAULT_WORKFLOW = {
  steps: [
    { type: "llm", prompt: "{{input}}" },
    { type: "output", field: "response" },
  ],
};

const STEPS = [
  { id: "identity", title: "Identity & goal" },
  { id: "tools", title: "Tools" },
  { id: "model", title: "Model & prompting" },
  { id: "memory", title: "Memory & knowledge" },
  { id: "planning", title: "Planning & execution" },
  { id: "reliability", title: "Reliability & learning" },
  { id: "cost", title: "Cost controls" },
  { id: "wallets", title: "Wallets & monetization" },
  { id: "collaboration", title: "Collaboration" },
  { id: "security", title: "Security & deploy" },
  { id: "workflow", title: "Workflow & create" },
];

const TOOL_TYPES = [
  { id: "api", label: "API tools" },
  { id: "browser", label: "Browser automation" },
  { id: "database", label: "Database access" },
  { id: "code", label: "Code execution" },
  { id: "webhook", label: "Webhooks / callbacks" },
  { id: "filesystem", label: "File operations" },
];

export default function NewAgentPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [config, setConfig] = useState<AgentConfig>(() => ({ ...DEFAULT_AGENT_CONFIG }));
  const [workflow, setWorkflow] = useState(JSON.stringify(DEFAULT_WORKFLOW, null, 2));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Collaboration: "Your agents" vs "Marketplace" tab and lists
  const [collabTab, setCollabTab] = useState<"yours" | "marketplace">("yours");
  const [yourAgents, setYourAgents] = useState<{ id: string; name: string }[]>([]);
  const [marketplaceAgents, setMarketplaceAgents] = useState<{ id: string; name: string }[]>([]);
  const [collabUserId, setCollabUserId] = useState<string | null>(null);
  const [collabLoading, setCollabLoading] = useState(false);

  const updateConfig = (partial: Partial<AgentConfig>) => {
    setConfig((c) => mergeConfig({ ...c, ...partial }));
  };

  const parseLines = (value: string) =>
    value
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);

  const parseCsv = (value: string) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  const toggleToolType = (toolType: string) => {
    const next = config.tools.enabledTypes.includes(toolType)
      ? config.tools.enabledTypes.filter((item) => item !== toolType)
      : [...config.tools.enabledTypes, toolType];
    updateConfig({ tools: { ...config.tools, enabledTypes: next } });
  };

  async function ensureUser() {
    const users = await fetch("/api/users").then((r) => r.json());
    if (users.length > 0) return users[0].id;
    const u = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Demo User", email: "demo@clawbank.io" }),
    }).then((r) => r.json());
    return u.id;
  }

  // Load "Your agents" and "Marketplace" when on collaboration step
  useEffect(() => {
    if (step !== 8 || !config.collaboration.enabled) return;
    let cancelled = false;
    setCollabLoading(true);
    Promise.all([
      ensureUser(),
      fetch("/api/agents").then((r) => r.json()),
      fetch("/api/marketplace").then((r) => r.json()),
    ])
      .then(([userId, agents, listings]: [string, { id: string; name: string; ownerId?: string }[], unknown]) => {
        if (cancelled) return;
        setCollabUserId(userId);
        setYourAgents((agents ?? []).filter((a) => a.ownerId === userId).map((a) => ({ id: a.id, name: a.name })));
        setMarketplaceAgents(
          (listings as { agentId: string; agent: { name: string } }[] ?? []).map((l) => ({
            id: l.agentId,
            name: l.agent?.name ?? l.agentId,
          }))
        );
      })
      .catch(() => { if (!cancelled) setYourAgents([]); setMarketplaceAgents([]); })
      .finally(() => { if (!cancelled) setCollabLoading(false); });
    return () => { cancelled = true; };
  }, [step, config.collaboration.enabled]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (step < STEPS.length - 1) {
      setStep((s) => Math.min(s + 1, STEPS.length - 1));
      return;
    }
    setError("");
    if (!name.trim()) {
      setError("Agent name is required.");
      setStep(0);
      return;
    }
    if (!config.goal.objective.trim()) {
      setError("Primary objective is required.");
      setStep(0);
      return;
    }
    if (!config.prompts.systemPrompt.trim()) {
      setError("System prompt is required.");
      setStep(2);
      return;
    }
    setLoading(true);
    try {
      const ownerId = await ensureUser();
      const systemPrompt = config.prompts.systemPrompt;
      const res = await fetch("/api/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || undefined,
          systemPrompt,
          workflow,
          ownerId,
          config,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error?.name?.[0] || data.error || "Failed to create");
      }
      const agent = await res.json();
      router.push(`/agents/${agent.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  const isLastStep = step === STEPS.length - 1;
  const canNext = step < STEPS.length - 1;
  const canPrev = step > 0;

  return (
    <div className="w-full max-w-5xl">
      <h1 className="text-3xl font-bold mb-2">Create Agent</h1>
      <p className="text-term-muted mb-8">
        Build a production-grade autonomous agent without code. Configure goals, tools, memory, planning, reliability, costs, wallets, and collaboration.
      </p>

      <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
        {STEPS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStep(i)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
              i === step
                ? "bg-claw-accent text-claw-primary"
                : "bg-claw-card text-slate-400 hover:text-white"
            }`}
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="card min-h-[420px]">
          {step === 0 && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Agent name *</label>
                  <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Freelance Scout" required />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Role / persona</label>
                  <input
                    className="input"
                    value={config.goal.role}
                    onChange={(e) => updateConfig({ goal: { ...config.goal, role: e.target.value } })}
                    placeholder="Autonomous research analyst"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Description</label>
                <textarea className="input min-h-[90px]" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What the agent does and who it serves." />
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Primary objective *</label>
                <textarea
                  className="input min-h-[100px]"
                  value={config.goal.objective}
                  onChange={(e) => updateConfig({ goal: { ...config.goal, objective: e.target.value } })}
                  placeholder="Describe the main mission of the agent."
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Success criteria (one per line)</label>
                  <textarea
                    className="input min-h-[110px]"
                    value={config.goal.successCriteria.join("\n")}
                    onChange={(e) => updateConfig({ goal: { ...config.goal, successCriteria: parseLines(e.target.value) } })}
                    placeholder={"Produces useful result\nUses approved tools only"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Stop conditions (one per line)</label>
                  <textarea
                    className="input min-h-[110px]"
                    value={config.goal.stopConditions.join("\n")}
                    onChange={(e) => updateConfig({ goal: { ...config.goal, stopConditions: parseLines(e.target.value) } })}
                    placeholder={"Goal completed\nBudget hit"}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Expected output format</label>
                <input
                  className="input"
                  value={config.goal.outputFormat}
                  onChange={(e) => updateConfig({ goal: { ...config.goal, outputFormat: e.target.value } })}
                  placeholder="Short summary + structured JSON"
                />
              </div>
            </div>
          )}
          {step === 1 && (
            <div className="space-y-6">
              <p className="text-term-muted">
                Select what this agent is allowed to use. Keep the toolset small for safety and lower cost.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {TOOL_TYPES.map((tool) => (
                  <label key={tool.id} className="flex items-center gap-3 p-3 rounded border border-term-border bg-term-bg/40 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.tools.enabledTypes.includes(tool.id)}
                      onChange={() => toggleToolType(tool.id)}
                    />
                    <span>{tool.label}</span>
                  </label>
                ))}
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Browser mode</label>
                  <select
                    className="input"
                    value={config.tools.browserMode}
                    onChange={(e) => updateConfig({ tools: { ...config.tools, browserMode: e.target.value as AgentConfig["tools"]["browserMode"] } })}
                  >
                    <option value="disabled">Disabled</option>
                    <option value="read_only">Read-only</option>
                    <option value="interactive">Interactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Database access</label>
                  <select
                    className="input"
                    value={config.tools.databaseAccess}
                    onChange={(e) => updateConfig({ tools: { ...config.tools, databaseAccess: e.target.value as AgentConfig["tools"]["databaseAccess"] } })}
                  >
                    <option value="none">None</option>
                    <option value="read">Read</option>
                    <option value="write">Write</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Code execution</label>
                  <select
                    className="input"
                    value={config.tools.codeExecutionMode}
                    onChange={(e) => updateConfig({ tools: { ...config.tools, codeExecutionMode: e.target.value as AgentConfig["tools"]["codeExecutionMode"] } })}
                  >
                    <option value="off">Off</option>
                    <option value="sandboxed">Sandboxed</option>
                    <option value="trusted">Trusted</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Selected tool names (comma-separated)</label>
                <input
                  className="input"
                  value={config.tools.selectedTools.join(", ")}
                  onChange={(e) => updateConfig({ tools: { ...config.tools, selectedTools: parseCsv(e.target.value) } })}
                  placeholder="crm-read, browser-search, email-draft"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Approval required for tools (comma-separated)</label>
                  <input
                    className="input"
                    value={config.tools.approvalRequiredFor.join(", ")}
                    onChange={(e) => updateConfig({ tools: { ...config.tools, approvalRequiredFor: parseCsv(e.target.value) } })}
                    placeholder="database-write, webhook-send"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Max tool calls per run</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    className="input"
                    value={config.tools.maxToolCallsPerRun}
                    onChange={(e) => updateConfig({ tools: { ...config.tools, maxToolCallsPerRun: parseInt(e.target.value, 10) || 1 } })}
                  />
                </div>
              </div>
            </div>
          )}
          {step === 2 && (
            <div className="space-y-8">
              <StepModel
                model={config.model}
                onChange={(m) => updateConfig({ model: { ...config.model, ...m } })}
              />
              <StepPrompts
                prompts={config.prompts}
                onChange={(p) => updateConfig({ prompts: { ...config.prompts, ...p } })}
              />
            </div>
          )}
          {step === 3 && (
            <div className="space-y-8">
              <StepMemory
                memory={config.memory}
                onChange={(m) => updateConfig({ memory: { ...config.memory, ...m } })}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Domain specialization</label>
                  <input
                    className="input"
                    value={config.knowledge.domain}
                    onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, domain: e.target.value } })}
                    placeholder="Travel, legal intake, customer support"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Vector store provider</label>
                  <input
                    className="input"
                    value={config.knowledge.vectorStoreProvider}
                    onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, vectorStoreProvider: e.target.value } })}
                    placeholder="pgvector"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.knowledge.vectorStoreEnabled}
                  onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, vectorStoreEnabled: e.target.checked } })}
                />
                <span>Enable vector retrieval for domain data</span>
              </label>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Embedding model</label>
                  <input
                    className="input"
                    value={config.knowledge.embeddingModel}
                    onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, embeddingModel: e.target.value } })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Chunk size</label>
                  <input
                    type="number"
                    min={100}
                    max={5000}
                    className="input"
                    value={config.knowledge.chunkSize}
                    onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, chunkSize: parseInt(e.target.value, 10) || 800 } })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Retrieval top-K</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    className="input"
                    value={config.knowledge.retrievalTopK}
                    onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, retrievalTopK: parseInt(e.target.value, 10) || 5 } })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Knowledge source IDs (comma-separated)</label>
                <input
                  className="input"
                  value={config.knowledge.sourceIds.join(", ")}
                  onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, sourceIds: parseCsv(e.target.value) } })}
                  placeholder="faq-index, pricing-docs, customer-handbook"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Specialization notes</label>
                <textarea
                  className="input min-h-[90px]"
                  value={config.knowledge.specializationNotes}
                  onChange={(e) => updateConfig({ knowledge: { ...config.knowledge, specializationNotes: e.target.value } })}
                  placeholder="What proprietary data, vocabulary, or domain rules should shape decisions?"
                />
              </div>
            </div>
          )}
          {step === 4 && (
            <div className="space-y-8">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Planning strategy</label>
                  <select
                    className="input"
                    value={config.planning.strategy}
                    onChange={(e) => updateConfig({ planning: { ...config.planning, strategy: e.target.value as AgentConfig["planning"]["strategy"] } })}
                  >
                    {PLANNING_STRATEGY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Execution mode</label>
                  <select
                    className="input"
                    value={config.planning.executionMode}
                    onChange={(e) => updateConfig({ planning: { ...config.planning, executionMode: e.target.value as AgentConfig["planning"]["executionMode"] } })}
                  >
                    {EXECUTION_MODE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Max steps</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    className="input"
                    value={config.planning.maxSteps}
                    onChange={(e) => updateConfig({ planning: { ...config.planning, maxSteps: parseInt(e.target.value, 10) || 1 } })}
                  />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.planning.reflectionEnabled}
                    onChange={(e) => updateConfig({ planning: { ...config.planning, reflectionEnabled: e.target.checked } })}
                  />
                  <span>Enable reflection after major steps</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.planning.selfCritiqueEnabled}
                    onChange={(e) => updateConfig({ planning: { ...config.planning, selfCritiqueEnabled: e.target.checked } })}
                  />
                  <span>Enable self-critique before final answer</span>
                </label>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Branch factor</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="input max-w-[180px]"
                  value={config.planning.branchFactor}
                  onChange={(e) => updateConfig({ planning: { ...config.planning, branchFactor: parseInt(e.target.value, 10) || 1 } })}
                />
              </div>
              <StepExecution
                execution={config.execution}
                onChange={(e) => updateConfig({ execution: { ...config.execution, ...e } })}
              />
              <StepEnergy
                energy={config.energy}
                onChange={(e) => updateConfig({ energy: { ...config.energy, ...e } })}
              />
            </div>
          )}
          {step === 5 && (
            <div className="space-y-8">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Validation mode</label>
                  <select
                    className="input"
                    value={config.reliability.validationMode}
                    onChange={(e) => updateConfig({ reliability: { ...config.reliability, validationMode: e.target.value as AgentConfig["reliability"]["validationMode"] } })}
                  >
                    {VALIDATION_MODE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Reliability retries</label>
                  <input
                    type="number"
                    min={0}
                    max={10}
                    className="input"
                    value={config.reliability.retries}
                    onChange={(e) => updateConfig({ reliability: { ...config.reliability, retries: parseInt(e.target.value, 10) || 0 } })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-term-muted mb-1">Fallback model IDs (comma-separated)</label>
                <input
                  className="input"
                  value={config.reliability.fallbackModels.join(", ")}
                  onChange={(e) => updateConfig({ reliability: { ...config.reliability, fallbackModels: parseCsv(e.target.value) } })}
                  placeholder="gpt-4.1-mini, claude-3-5-sonnet"
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.reliability.requireHumanApproval}
                    onChange={(e) => updateConfig({ reliability: { ...config.reliability, requireHumanApproval: e.target.checked } })}
                  />
                  <span>Require human approval for sensitive actions</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.reliability.autoRecovery}
                    onChange={(e) => updateConfig({ reliability: { ...config.reliability, autoRecovery: e.target.checked } })}
                  />
                  <span>Auto-recover from transient failures</span>
                </label>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Learning mode</label>
                  <select
                    className="input"
                    value={config.learning.adaptationMode}
                    onChange={(e) => updateConfig({ learning: { ...config.learning, adaptationMode: e.target.value as AgentConfig["learning"]["adaptationMode"] } })}
                  >
                    {ADAPTATION_MODE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.learning.collectFeedback}
                      onChange={(e) => updateConfig({ learning: { ...config.learning, collectFeedback: e.target.checked } })}
                    />
                    <span>Collect operator feedback</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.learning.saveSuccessfulPatterns}
                      onChange={(e) => updateConfig({ learning: { ...config.learning, saveSuccessfulPatterns: e.target.checked } })}
                    />
                    <span>Save successful patterns</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.learning.improvePromptsFromRuns}
                      onChange={(e) => updateConfig({ learning: { ...config.learning, improvePromptsFromRuns: e.target.checked } })}
                    />
                    <span>Suggest prompt improvements from runs</span>
                  </label>
                </div>
              </div>
            </div>
          )}
          {step === 6 && (
            <div className="space-y-8">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Max tokens per run</label>
                  <input
                    type="number"
                    min={100}
                    max={1000000}
                    className="input"
                    value={config.costControl.maxTokensPerRun}
                    onChange={(e) => updateConfig({ costControl: { ...config.costControl, maxTokensPerRun: parseInt(e.target.value, 10) || 100 } })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Preferred model tier</label>
                  <select
                    className="input"
                    value={config.costControl.preferredModelTier}
                    onChange={(e) => updateConfig({ costControl: { ...config.costControl, preferredModelTier: e.target.value as AgentConfig["costControl"]["preferredModelTier"] } })}
                  >
                    {MODEL_TIER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Max USD per run</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className="input"
                    value={config.costControl.maxUsdPerRun}
                    onChange={(e) => updateConfig({ costControl: { ...config.costControl, maxUsdPerRun: parseFloat(e.target.value) || 0 } })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Max USD per day</label>
                  <input
                    type="number"
                    min={0}
                    step={0.01}
                    className="input"
                    value={config.costControl.maxUsdPerDay}
                    onChange={(e) => updateConfig({ costControl: { ...config.costControl, maxUsdPerDay: parseFloat(e.target.value) || 0 } })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.costControl.stopWhenBudgetHit}
                  onChange={(e) => updateConfig({ costControl: { ...config.costControl, stopWhenBudgetHit: e.target.checked } })}
                />
                <span>Stop execution when budget limit is hit</span>
              </label>
            </div>
          )}
          {step === 7 && (
            <div className="space-y-8">
              <StepWalletsBudget
                wallet={config.wallet}
                budget={config.budget}
                onWalletChange={(w) => updateConfig({ wallet: { ...config.wallet, ...w } })}
                onBudgetChange={(b) => updateConfig({ budget: { ...config.budget, ...b } })}
              />
              <StepPricing
                pricing={config.pricing}
                onChange={(p) => updateConfig({ pricing: { ...config.pricing, ...p } })}
              />
            </div>
          )}
          {step === 8 && (
            <div className="space-y-8">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.collaboration.enabled}
                  onChange={(e) => updateConfig({ collaboration: { ...config.collaboration, enabled: e.target.checked } })}
                />
                <span>Enable multi-agent collaboration</span>
              </label>

              {config.collaboration.enabled && (
                <>
                  <div className="card space-y-4">
                    <h3 className="font-semibold">How to choose collaborators</h3>
                    <p className="text-term-muted text-sm">
                      Use a strict list of agents, discover from the marketplace at runtime, or both (prefer list, then marketplace).
                    </p>
                    <div className="space-y-3">
                      {COLLABORATION_DISCOVERY_MODE_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className="flex items-start gap-3 p-3 rounded-lg border border-term-border bg-term-bg/40 cursor-pointer hover:border-claw-accent/50"
                        >
                          <input
                            type="radio"
                            name="discoveryMode"
                            checked={config.collaboration.discoveryMode === opt.value}
                            onChange={() =>
                              updateConfig({
                                collaboration: {
                                  ...config.collaboration,
                                  discoveryMode: opt.value,
                                },
                              })
                            }
                            className="mt-1"
                          />
                          <div>
                            <span className="font-medium">{opt.label}</span>
                            <p className="text-term-muted text-sm mt-0.5">{opt.description}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  {(config.collaboration.discoveryMode === "strict" || config.collaboration.discoveryMode === "both") && (
                    <div className="card space-y-4">
                      <h3 className="font-semibold">
                        {config.collaboration.discoveryMode === "both"
                          ? "Preferred collaborators (used first when available)"
                          : "Child agents (only these will be used)"}
                      </h3>
                      <p className="text-term-muted text-sm">
                        Choose from <strong>Your agents</strong> (agents you created) or <strong>Marketplace</strong> (published agents). Add via the dropdown; selected agents are listed below.
                      </p>

                      <div className="flex gap-2 border-b border-term-border pb-2">
                        <button
                          type="button"
                          className={`px-3 py-1.5 rounded text-sm font-medium ${collabTab === "yours" ? "bg-claw-accent/20 text-claw-accent" : "text-term-muted hover:text-term-text"}`}
                          onClick={() => setCollabTab("yours")}
                        >
                          Your agents
                        </button>
                        <button
                          type="button"
                          className={`px-3 py-1.5 rounded text-sm font-medium ${collabTab === "marketplace" ? "bg-claw-accent/20 text-claw-accent" : "text-term-muted hover:text-term-text"}`}
                          onClick={() => setCollabTab("marketplace")}
                        >
                          Marketplace
                        </button>
                      </div>

                      {collabLoading ? (
                        <p className="text-term-muted text-sm">Loading agents…</p>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex gap-2 flex-wrap items-center">
                            <label className="sr-only">Add collaborator</label>
                            <select
                              className="input flex-1 min-w-[200px]"
                              value=""
                              onChange={(e) => {
                                const id = e.target.value;
                                if (!id) return;
                                const next = config.collaboration.childAgentIds.includes(id)
                                  ? config.collaboration.childAgentIds
                                  : [...config.collaboration.childAgentIds, id];
                                updateConfig({ collaboration: { ...config.collaboration, childAgentIds: next } });
                                e.target.value = "";
                              }}
                            >
                              <option value="">— Select an agent to add —</option>
                              {(collabTab === "yours" ? yourAgents : marketplaceAgents)
                                .filter((a) => !config.collaboration.childAgentIds.includes(a.id))
                                .map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.name} ({a.id.slice(0, 8)}…)
                                  </option>
                                ))}
                              {(collabTab === "yours" ? yourAgents : marketplaceAgents).length > 0 &&
                                (collabTab === "yours" ? yourAgents : marketplaceAgents).every((a) =>
                                  config.collaboration.childAgentIds.includes(a.id)
                                ) && (
                                  <option value="" disabled>All selected in this tab</option>
                                )}
                            </select>
                          </div>

                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-medium text-term-muted">Selected collaborators</span>
                              {config.collaboration.childAgentIds.length > 0 && (
                                <button
                                  type="button"
                                  className="text-sm text-term-muted hover:text-red-400"
                                  onClick={() =>
                                    updateConfig({ collaboration: { ...config.collaboration, childAgentIds: [] } })
                                  }
                                >
                                  Clear all
                                </button>
                              )}
                            </div>
                            {config.collaboration.childAgentIds.length === 0 ? (
                              <p className="text-term-muted text-sm">None selected. Use the dropdown above to add agents.</p>
                            ) : (
                              <ul className="space-y-2">
                                {config.collaboration.childAgentIds.map((id) => {
                                  const name =
                                    yourAgents.find((a) => a.id === id)?.name ??
                                    marketplaceAgents.find((a) => a.id === id)?.name ??
                                    id;
                                  return (
                                    <li
                                      key={id}
                                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-term-bg/60 border border-term-border"
                                    >
                                      <span className="truncate">{name}</span>
                                      <span className="text-term-muted font-mono text-xs shrink-0">{id.slice(0, 8)}…</span>
                                      <button
                                        type="button"
                                        className="btn btn-secondary text-xs py-1 shrink-0"
                                        onClick={() =>
                                          updateConfig({
                                            collaboration: {
                                              ...config.collaboration,
                                              childAgentIds: config.collaboration.childAgentIds.filter((x) => x !== id),
                                            },
                                          })
                                        }
                                      >
                                        Remove
                                      </button>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </div>
                        </div>
                      )}

                      <div>
                        <label className="block text-sm font-medium text-term-muted mb-1">Coordinator mode</label>
                        <select
                          className="input max-w-xs"
                          value={config.collaboration.coordinatorMode}
                          onChange={(e) =>
                            updateConfig({
                              collaboration: {
                                ...config.collaboration,
                                coordinatorMode: e.target.value as AgentConfig["collaboration"]["coordinatorMode"],
                              },
                            })
                          }
                        >
                          {COORDINATOR_MODE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {(config.collaboration.discoveryMode === "marketplace" || config.collaboration.discoveryMode === "both") && (
                    <div className="card space-y-4">
                      <h3 className="font-semibold">How to choose best from marketplace</h3>
                      <p className="text-term-muted text-sm">
                        Set the priority order for selecting collaborators. First criterion wins; then tie-break by next.
                      </p>
                      <div className="space-y-2">
                        {(config.collaboration.marketplaceCriteriaOrder ?? ["price", "relevance"]).map((factor, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="text-term-muted w-6">{idx + 1}.</span>
                            <select
                              className="input flex-1"
                              value={factor}
                              onChange={(e) => {
                                const next = [...(config.collaboration.marketplaceCriteriaOrder ?? ["price", "relevance"])];
                                next[idx] = e.target.value as MarketplaceSelectionFactor;
                                updateConfig({ collaboration: { ...config.collaboration, marketplaceCriteriaOrder: next } });
                              }}
                            >
                              {MARKETPLACE_SELECTION_FACTOR_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="btn btn-secondary text-sm py-1"
                              onClick={() => {
                                const next = (config.collaboration.marketplaceCriteriaOrder ?? ["price", "relevance"]).filter(
                                  (_, i) => i !== idx
                                );
                                updateConfig({ collaboration: { ...config.collaboration, marketplaceCriteriaOrder: next } });
                              }}
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="btn btn-secondary text-sm"
                          onClick={() => {
                            const current = config.collaboration.marketplaceCriteriaOrder ?? ["price", "relevance"];
                            const remaining = MARKETPLACE_SELECTION_FACTOR_OPTIONS.map((o) => o.value).filter(
                              (f) => !current.includes(f)
                            );
                            if (remaining.length)
                              updateConfig({
                                collaboration: {
                                  ...config.collaboration,
                                  marketplaceCriteriaOrder: [...current, remaining[0]],
                                },
                              });
                          }}
                        >
                          + Add criterion
                        </button>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-term-muted mb-1">
                          Custom description (optional; when using &quot;Custom&quot; factor)
                        </label>
                        <input
                          className="input"
                          value={config.collaboration.marketplaceCustomDescription ?? ""}
                          onChange={(e) =>
                            updateConfig({
                              collaboration: { ...config.collaboration, marketplaceCustomDescription: e.target.value },
                            })
                          }
                          placeholder="e.g. prefer agents with code execution"
                        />
                      </div>
                    </div>
                  )}

                  <div className="card space-y-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={config.collaboration.allowExternalAgents}
                        onChange={(e) =>
                          updateConfig({
                            collaboration: {
                              ...config.collaboration,
                              allowExternalAgents: e.target.checked,
                            },
                          })
                        }
                      />
                      <span>Allow external agents (outside this marketplace)</span>
                    </label>
                    <p className="text-term-muted text-sm">
                      Register external connectors. Use{" "}
                      <code className="text-claw-accent">agentId: &quot;external:&lt;id&gt;&quot;</code> in a{" "}
                      <code className="text-claw-accent">call_agent</code> workflow step.
                    </p>
                    {config.collaboration.allowExternalAgents && (
                      <div className="space-y-3">
                        {(config.collaboration.externalAgents ?? []).map((ext, idx) => (
                          <div key={ext.id || idx} className="p-3 rounded-lg border border-term-border bg-term-bg/40 space-y-3">
                            <div className="grid gap-3 md:grid-cols-2">
                              <div>
                                <label className="block text-sm text-term-muted mb-1">External ID</label>
                                <input
                                  className="input"
                                  value={ext.id}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = { ...ext, id: e.target.value.trim() };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                  placeholder="github-pr-bot"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-term-muted mb-1">Name</label>
                                <input
                                  className="input"
                                  value={ext.name}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = { ...ext, name: e.target.value };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                  placeholder="GitHub PR Agent"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-term-muted mb-1">Provider</label>
                                <select
                                  className="input"
                                  value={ext.provider}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = {
                                      ...ext,
                                      provider: e.target.value as (typeof EXTERNAL_AGENT_PROVIDER_OPTIONS)[number]["value"],
                                    };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                >
                                  {EXTERNAL_AGENT_PROVIDER_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-sm text-term-muted mb-1">Endpoint URL</label>
                                <input
                                  className="input"
                                  value={ext.endpointUrl}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = { ...ext, endpointUrl: e.target.value };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                  placeholder="https://..."
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-term-muted mb-1">API key env var (optional)</label>
                                <input
                                  className="input"
                                  value={ext.apiKeyEnvVar ?? ""}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = { ...ext, apiKeyEnvVar: e.target.value || null };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                  placeholder="EXTERNAL_GITHUB_AGENT_KEY"
                                />
                              </div>
                              <div>
                                <label className="block text-sm text-term-muted mb-1">MCP tool name (optional)</label>
                                <input
                                  className="input"
                                  value={ext.mcpToolName ?? ""}
                                  onChange={(e) => {
                                    const next = [...(config.collaboration.externalAgents ?? [])];
                                    next[idx] = { ...ext, mcpToolName: e.target.value || null };
                                    updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                  }}
                                  placeholder="run"
                                />
                              </div>
                            </div>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={ext.enabled}
                                onChange={(e) => {
                                  const next = [...(config.collaboration.externalAgents ?? [])];
                                  next[idx] = { ...ext, enabled: e.target.checked };
                                  updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                                }}
                              />
                              <span>Enabled</span>
                            </label>
                            <button
                              type="button"
                              className="btn btn-secondary text-sm py-1"
                              onClick={() => {
                                const next = (config.collaboration.externalAgents ?? []).filter((_, i) => i !== idx);
                                updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                              }}
                            >
                              Remove connector
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="btn btn-secondary text-sm"
                          onClick={() => {
                            const next = [...(config.collaboration.externalAgents ?? [])];
                            next.push({
                              id: `external-${next.length + 1}`,
                              name: "External Agent",
                              provider: "webhook",
                              endpointUrl: "",
                              apiKeyEnvVar: null,
                              mcpToolName: "run",
                              defaultHeaders: {},
                              enabled: true,
                            });
                            updateConfig({ collaboration: { ...config.collaboration, externalAgents: next } });
                          }}
                        >
                          + Add external connector
                        </button>
                      </div>
                    )}
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.collaboration.allowDelegation}
                      onChange={(e) =>
                        updateConfig({ collaboration: { ...config.collaboration, allowDelegation: e.target.checked } })
                      }
                    />
                    <span>Allow this agent to delegate tasks to child agents</span>
                  </label>

                  <p className="text-term-muted text-sm">
                    In the workflow, use <code className="text-claw-accent">agentId: &quot;marketplace&quot;</code> in a{" "}
                    <code className="text-claw-accent">call_agent</code> step to let the runtime pick the best collaborator from the marketplace using the criteria above.
                  </p>
                  {config.collaboration.allowExternalAgents && (
                    <p className="text-term-muted text-sm">
                      To call external connectors, set{" "}
                      <code className="text-claw-accent">agentId: &quot;external:&lt;connector-id&gt;&quot;</code> in a{" "}
                      <code className="text-claw-accent">call_agent</code> step.
                    </p>
                  )}
                </>
              )}
            </div>
          )}
          {step === 9 && (
            <div className="space-y-8">
              <StepSecurity
                security={config.security}
                onChange={(s) => updateConfig({ security: { ...config.security, ...s } })}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Run mode</label>
                  <select
                    className="input"
                    value={config.deployment.runMode}
                    onChange={(e) => updateConfig({ deployment: { ...config.deployment, runMode: e.target.value as AgentConfig["deployment"]["runMode"] } })}
                  >
                    <option value="background">Background</option>
                    <option value="interactive">Interactive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-term-muted mb-1">Schedule cron (optional)</label>
                  <input
                    className="input"
                    value={config.deployment.scheduleCron ?? ""}
                    onChange={(e) => updateConfig({ deployment: { ...config.deployment, scheduleCron: e.target.value || null } })}
                    placeholder="0 9 * * 1-5"
                  />
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.deployment.autoStartOnPublish}
                    onChange={(e) => updateConfig({ deployment: { ...config.deployment, autoStartOnPublish: e.target.checked } })}
                  />
                  <span>Auto-start when published</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.deployment.emitWebhookOnCompletion}
                    onChange={(e) => updateConfig({ deployment: { ...config.deployment, emitWebhookOnCompletion: e.target.checked } })}
                  />
                  <span>Emit webhook on completion</span>
                </label>
              </div>
            </div>
          )}
          {step === 10 && (
            <div className="space-y-4">
              <p className="text-term-muted text-sm">
                Define the workflow steps. The rest of the builder config controls goals, planning, tools, memory, collaboration, and deployment. Use <code className="text-claw-accent">&#123;&#123;input&#125;&#125;</code> for user message.
              </p>
              <textarea
                className="input min-h-[220px] font-mono text-sm"
                value={workflow}
                onChange={(e) => setWorkflow(e.target.value)}
                required
                placeholder='{"steps": [...]}'
              />
              <div className="text-sm text-term-muted space-y-1">
                <p>Recommended start:</p>
                <p><code>{"{ type: \"llm\", prompt: \"{{input}}\" }"}</code></p>
                <p><code>{"{ type: \"call_agent\", agentId: \"reviewer-agent\" }"}</code></p>
                <p><code>{"{ type: \"output\", field: \"response\" }"}</code></p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="card bg-term-bg/40">
                  <h3 className="mb-2">Review</h3>
                  <ul className="text-sm text-term-muted space-y-1">
                    <li>Name: <span className="text-term-text">{name || "Untitled agent"}</span></li>
                    <li>Goal: <span className="text-term-text">{config.goal.objective || "Not set"}</span></li>
                    <li>Tools: <span className="text-term-text">{config.tools.enabledTypes.join(", ") || "None"}</span></li>
                    <li>Model: <span className="text-term-text">{config.model.provider} / {config.model.modelId}</span></li>
                    <li>Planning: <span className="text-term-text">{config.planning.strategy} / {config.planning.executionMode}</span></li>
                    <li>Memory: <span className="text-term-text">{config.memory.mode}{config.knowledge.domain ? ` / ${config.knowledge.domain}` : ""}</span></li>
                  </ul>
                </div>
                <div className="card bg-term-bg/40">
                  <h3 className="mb-2">Limits</h3>
                  <ul className="text-sm text-term-muted space-y-1">
                    <li>Max USD/run: <span className="text-term-text">${config.costControl.maxUsdPerRun}</span></li>
                    <li>Max USD/day: <span className="text-term-text">${config.costControl.maxUsdPerDay}</span></li>
                    <li>Wallets: <span className="text-term-text">{config.wallet.maxWalletsAllowed}</span></li>
                    <li>Pricing: <span className="text-term-text">{config.pricing.isFree ? "Free" : `$${config.pricing.pricePerRequest}/req + context`}</span></li>
                    <li>Collaboration: <span className="text-term-text">{config.collaboration.enabled ? `${config.collaboration.discoveryMode ?? "strict"}${(config.collaboration.discoveryMode === "marketplace" || config.collaboration.discoveryMode === "both") && (config.collaboration.marketplaceCriteriaOrder?.length) ? ` (${config.collaboration.marketplaceCriteriaOrder.join(" → ")})` : ""}${config.collaboration.allowExternalAgents ? ` + external (${config.collaboration.externalAgents?.filter((a) => a.enabled).length ?? 0})` : ""}` : "Off"}</span></li>
                    <li>Run mode: <span className="text-term-text">{config.deployment.runMode}</span></li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <div className="flex gap-3">
          {canPrev && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setStep((s) => s - 1)}
            >
              Previous
            </button>
          )}
          {canNext && (
            <button type="submit" className="btn btn-primary">
              Next
            </button>
          )}
          {isLastStep && (
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? "Creating…" : "Create Agent"}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => router.back()}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
