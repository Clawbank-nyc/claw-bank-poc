"use client";

import type { MemoryConfig } from "@/lib/agent-config";
import { MEMORY_MODE_OPTIONS } from "@/lib/agent-config";

export function StepMemory({
  memory,
  onChange,
}: {
  memory: MemoryConfig;
  onChange: (m: Partial<MemoryConfig>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Memory mode</label>
        <select
          className="input"
          value={memory.mode}
          onChange={(e) => onChange({ mode: e.target.value as MemoryConfig["mode"] })}
        >
          {MEMORY_MODE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Max context tokens</label>
        <input
          type="number"
          min={256}
          max={200000}
          step={1024}
          className="input max-w-[180px]"
          value={memory.maxContextTokens}
          onChange={(e) => onChange({ maxContextTokens: parseInt(e.target.value, 10) || 8192 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Max past turns (in context)</label>
        <input
          type="number"
          min={0}
          max={100}
          className="input max-w-[120px]"
          value={memory.maxPastTurns}
          onChange={(e) => onChange({ maxPastTurns: parseInt(e.target.value, 10) || 20 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Persistence</label>
        <select
          className="input max-w-[200px]"
          value={memory.persistence}
          onChange={(e) => onChange({ persistence: e.target.value as MemoryConfig["persistence"] })}
        >
          <option value="none">None</option>
          <option value="session">Session</option>
          <option value="durable">Durable</option>
        </select>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={memory.useKnowledgeGraphForCostOptimization}
          onChange={(e) => onChange({ useKnowledgeGraphForCostOptimization: e.target.checked })}
        />
        <span className="text-sm">Use knowledge graph to optimize cost</span>
      </label>
      <p className="text-xs text-slate-500">
        Cache/semantic reuse to reduce repeated LLM calls.
      </p>
      {memory.mode === "rag" && (
        <>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">RAG max chunks</label>
            <input
              type="number"
              min={1}
              max={50}
              className="input max-w-[100px]"
              value={memory.ragMaxChunks}
              onChange={(e) => onChange({ ragMaxChunks: parseInt(e.target.value, 10) || 5 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">RAG similarity threshold (0–1)</label>
            <input
              type="number"
              min={0}
              max={1}
              step={0.1}
              className="input max-w-[100px]"
              value={memory.ragSimilarityThreshold}
              onChange={(e) => onChange({ ragSimilarityThreshold: parseFloat(e.target.value) || 0.7 })}
            />
          </div>
        </>
      )}
    </div>
  );
}
