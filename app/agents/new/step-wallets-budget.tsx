"use client";

import type { WalletConfig, BudgetConfig } from "@/lib/agent-config";

export function StepWalletsBudget({
  wallet,
  budget,
  onWalletChange,
  onBudgetChange,
}: {
  wallet: WalletConfig;
  budget: BudgetConfig;
  onWalletChange: (w: Partial<WalletConfig>) => void;
  onBudgetChange: (b: Partial<BudgetConfig>) => void;
}) {
  return (
    <div className="space-y-8">
      <section>
        <h3 className="text-lg font-semibold text-slate-200 mb-4">Wallets</h3>
        <p className="text-sm text-slate-400 mb-4">
          Control how many Solana wallets this agent can have and spending caps per wallet.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Max wallets allowed</label>
            <input
              type="number"
              min={0}
              max={100}
              className="input"
              value={wallet.maxWalletsAllowed}
              onChange={(e) => onWalletChange({ maxWalletsAllowed: parseInt(e.target.value, 10) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Daily spend cap (USD)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              className="input"
              value={wallet.dailySpendCapUsd}
              onChange={(e) => onWalletChange({ dailySpendCapUsd: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Weekly spend cap (USD)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              className="input"
              value={wallet.weeklySpendCapUsd}
              onChange={(e) => onWalletChange({ weeklySpendCapUsd: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Monthly spend cap (USD)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              className="input"
              value={wallet.monthlySpendCapUsd}
              onChange={(e) => onWalletChange({ monthlySpendCapUsd: parseFloat(e.target.value) || 0 })}
            />
          </div>
        </div>
        <div className="flex gap-6 mt-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={wallet.allowIncomingTransfers}
              onChange={(e) => onWalletChange({ allowIncomingTransfers: e.target.checked })}
            />
            <span className="text-sm">Allow incoming transfers</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={wallet.allowOutgoingTransfers}
              onChange={(e) => onWalletChange({ allowOutgoingTransfers: e.target.checked })}
            />
            <span className="text-sm">Allow outgoing transfers</span>
          </label>
        </div>
      </section>
      <section>
        <h3 className="text-lg font-semibold text-slate-200 mb-4">Budget (global)</h3>
        <p className="text-sm text-slate-400 mb-4">
          Overall spend limits for this agent (all usage, including LLM and marketplace).
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Daily budget (USD)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              className="input"
              value={budget.dailyBudgetUsd}
              onChange={(e) => onBudgetChange({ dailyBudgetUsd: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Monthly budget (USD)</label>
            <input
              type="number"
              min={0}
              step={0.01}
              className="input"
              value={budget.monthlyBudgetUsd}
              onChange={(e) => onBudgetChange({ monthlyBudgetUsd: parseFloat(e.target.value) || 0 })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Alert at % usage</label>
            <input
              type="number"
              min={0}
              max={100}
              className="input"
              value={budget.alertAtPercentUsage}
              onChange={(e) => onBudgetChange({ alertAtPercentUsage: parseInt(e.target.value, 10) || 0 })}
            />
          </div>
        </div>
        <label className="flex items-center gap-2 mt-4 cursor-pointer">
          <input
            type="checkbox"
            checked={budget.pauseWhenOverBudget}
            onChange={(e) => onBudgetChange({ pauseWhenOverBudget: e.target.checked })}
          />
          <span className="text-sm">Pause agent when over budget</span>
        </label>
      </section>
    </div>
  );
}
