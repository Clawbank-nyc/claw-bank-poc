"use client";

import type { MultiPromptConfig } from "@/lib/agent-config";

export function StepPrompts({
  prompts,
  onChange,
}: {
  prompts: MultiPromptConfig;
  onChange: (p: Partial<MultiPromptConfig>) => void;
}) {
  const addFallback = () => {
    const list = prompts.fallbackPrompts ?? [];
    onChange({
      fallbackPrompts: [...list, { label: `Fallback ${list.length + 1}`, prompt: "You are a concise fallback assistant." }],
    });
  };
  const updateFallback = (index: number, field: "label" | "prompt", value: string) => {
    const list = [...(prompts.fallbackPrompts ?? [])];
    if (!list[index]) return;
    list[index] = { ...list[index], [field]: value };
    onChange({ fallbackPrompts: list });
  };
  const removeFallback = (index: number) => {
    const list = (prompts.fallbackPrompts ?? []).filter((_, i) => i !== index);
    onChange({ fallbackPrompts: list });
  };

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">System prompt *</label>
        <textarea
          className="input min-h-[120px] font-mono text-sm"
          value={prompts.systemPrompt}
          onChange={(e) => onChange({ systemPrompt: e.target.value })}
          placeholder="Primary instructions for the agent..."
          required
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Pre-user prompt (optional)</label>
        <textarea
          className="input min-h-[60px] font-mono text-sm"
          value={prompts.preUserPrompt ?? ""}
          onChange={(e) => onChange({ preUserPrompt: e.target.value || null })}
          placeholder="Injected before the user message"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Post-user prompt (optional)</label>
        <textarea
          className="input min-h-[60px] font-mono text-sm"
          value={prompts.postUserPrompt ?? ""}
          onChange={(e) => onChange({ postUserPrompt: e.target.value || null })}
          placeholder="e.g. Answer in JSON. Be concise."
        />
      </div>
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-300">Fallback prompts</label>
        <button type="button" onClick={addFallback} className="btn btn-secondary text-sm">
          Add fallback
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Use fallback when the primary fails (e.g. rate limit) or during low-energy windows.
      </p>
      {(prompts.fallbackPrompts ?? []).map((fb, i) => (
        <div key={i} className="card space-y-2">
          <div className="flex justify-between">
            <input
              className="input max-w-[200px]"
              value={fb.label}
              onChange={(e) => updateFallback(i, "label", e.target.value)}
              placeholder="Label"
            />
            <button type="button" onClick={() => removeFallback(i)} className="text-red-400 hover:underline text-sm">
              Remove
            </button>
          </div>
          <textarea
            className="input min-h-[80px] font-mono text-sm"
            value={fb.prompt}
            onChange={(e) => updateFallback(i, "prompt", e.target.value)}
            placeholder="Fallback system prompt"
          />
        </div>
      ))}
      <div className="flex gap-6">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={prompts.useFallbackOnError}
            onChange={(e) => onChange({ useFallbackOnError: e.target.checked })}
          />
          <span className="text-sm">Use fallback on error</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={prompts.useFallbackDuringLowEnergy}
            onChange={(e) => onChange({ useFallbackDuringLowEnergy: e.target.checked })}
          />
          <span className="text-sm">Use fallback during low-energy</span>
        </label>
      </div>
    </div>
  );
}
