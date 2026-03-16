"use client";

import type { EnergyScheduleConfig } from "@/lib/agent-config";

export function StepEnergy({
  energy,
  onChange,
}: {
  energy: EnergyScheduleConfig;
  onChange: (e: Partial<EnergyScheduleConfig>) => void;
}) {
  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-400">
        Control when the agent runs and when to use cheaper models or fallbacks (energy saving).
      </p>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={energy.energySavingMode}
          onChange={(e) => onChange({ energySavingMode: e.target.checked })}
        />
        <span className="text-sm font-medium">Energy saving mode</span>
      </label>
      <p className="text-xs text-slate-500">
        When on, use smaller model or fallback during low-energy windows.
      </p>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={energy.runDuringOffHours}
          onChange={(e) => onChange({ runDuringOffHours: e.target.checked })}
        />
        <span className="text-sm">Run during off-hours (24/7)</span>
      </label>
      <p className="text-xs text-slate-500">
        If off, agent only runs during working hours.
      </p>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Working hours per week (0 = no cap)</label>
        <input
          type="number"
          min={0}
          max={168}
          className="input max-w-[120px]"
          value={energy.workingHoursPerWeek}
          onChange={(e) => onChange({ workingHoursPerWeek: parseInt(e.target.value, 10) || 0 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Low-energy schedule (cron)</label>
        <input
          className="input font-mono text-sm"
          value={energy.lowEnergyScheduleCron ?? ""}
          onChange={(e) => onChange({ lowEnergyScheduleCron: e.target.value || null })}
          placeholder="e.g. 0 0-6 * * * (midnight–6am daily)"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Low-energy hours UTC (simple)</label>
        <input
          className="input font-mono text-sm max-w-[200px]"
          value={energy.lowEnergyHoursUtc ?? ""}
          onChange={(e) => onChange({ lowEnergyHoursUtc: e.target.value || null })}
          placeholder="e.g. 0-6 for midnight–6am UTC"
        />
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={energy.lowEnergyUseFallbackModel}
          onChange={(e) => onChange({ lowEnergyUseFallbackModel: e.target.checked })}
        />
        <span className="text-sm">Use fallback model during low-energy</span>
      </label>
    </div>
  );
}
