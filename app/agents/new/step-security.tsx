"use client";

import type { SecurityConfig } from "@/lib/agent-config";
import { CALLER_POLICY_OPTIONS } from "@/lib/agent-config";

export function StepSecurity({
  security,
  onChange,
}: {
  security: SecurityConfig;
  onChange: (s: Partial<SecurityConfig>) => void;
}) {
  const isAllowlist = security.callerPolicy === "allowlist";

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Who can invoke this agent</label>
        <select
          className="input max-w-[240px]"
          value={security.callerPolicy}
          onChange={(e) => onChange({ callerPolicy: e.target.value as SecurityConfig["callerPolicy"] })}
        >
          {CALLER_POLICY_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>
      {isAllowlist && (
        <>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Allowlist agent IDs (comma-separated)</label>
            <input
              className="input font-mono text-sm"
              value={security.allowlistAgentIds?.join(", ") ?? ""}
              onChange={(e) =>
                onChange({
                  allowlistAgentIds: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="agent-id-1, agent-id-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Allowlist user IDs (comma-separated)</label>
            <input
              className="input font-mono text-sm"
              value={security.allowlistUserIds?.join(", ") ?? ""}
              onChange={(e) =>
                onChange({
                  allowlistUserIds: e.target.value
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              placeholder="user-id-1, user-id-2"
            />
          </div>
        </>
      )}
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={security.requireApiKeyForProgrammatic}
          onChange={(e) => onChange({ requireApiKeyForProgrammatic: e.target.checked })}
        />
        <span className="text-sm">Require API key for programmatic access</span>
      </label>
      <div>
        <label className="block text-sm font-medium text-slate-300 mb-1">Allowed origins (CORS, comma-separated)</label>
        <input
          className="input font-mono text-sm"
          value={security.allowedOrigins?.join(", ") ?? "*"}
          onChange={(e) =>
            onChange({
              allowedOrigins: e.target.value
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="* or https://app.example.com"
        />
      </div>
    </div>
  );
}
