"use client";

import type { ExecutionConfig } from "@/lib/agent-config";

export function StepExecution({
  execution,
  onChange,
}: {
  execution: ExecutionConfig;
  onChange: (e: Partial<ExecutionConfig>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Timeout (ms)</label>
        <input
          type="number"
          min={1000}
          max={300000}
          step={1000}
          className="input max-w-[160px]"
          value={execution.timeoutMs}
          onChange={(e) => onChange({ timeoutMs: parseInt(e.target.value, 10) || 60000 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Stream timeout (ms)</label>
        <input
          type="number"
          min={5000}
          max={120000}
          step={1000}
          className="input max-w-[160px]"
          value={execution.streamTimeoutMs}
          onChange={(e) => onChange({ streamTimeoutMs: parseInt(e.target.value, 10) || 30000 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Max retries</label>
        <input
          type="number"
          min={0}
          max={10}
          className="input max-w-[100px]"
          value={execution.maxRetries}
          onChange={(e) => onChange({ maxRetries: parseInt(e.target.value, 10) || 0 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Rate limit (req/min, 0 = no limit)</label>
        <input
          type="number"
          min={0}
          max={1000}
          className="input max-w-[120px]"
          value={execution.rateLimitPerMinute}
          onChange={(e) => onChange({ rateLimitPerMinute: parseInt(e.target.value, 10) || 0 })}
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Concurrency limit</label>
        <input
          type="number"
          min={1}
          max={100}
          className="input max-w-[100px]"
          value={execution.concurrencyLimit}
          onChange={(e) => onChange({ concurrencyLimit: parseInt(e.target.value, 10) || 10 })}
        />
      </div>
    </div>
  );
}
