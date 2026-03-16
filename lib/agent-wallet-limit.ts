import { prisma } from "./db";
import { mergeConfig, type AgentConfig } from "./agent-config";

/** Get max wallets allowed for an agent from its config (agent-level or latest version). */
export async function getAgentMaxWalletsAllowed(agentId: string): Promise<number> {
  const agent = await prisma.agent.findUnique({
    where: { id: agentId },
    select: { config: true },
  });
  if (!agent) return 1;
  try {
    const config = mergeConfig(
      agent.config ? (JSON.parse(agent.config) as Partial<AgentConfig>) : null
    );
    return Math.max(1, config.wallet.maxWalletsAllowed ?? 1);
  } catch {
    return 1;
  }
}

/** Count existing wallets for an agent. */
export async function countAgentWallets(agentId: string): Promise<number> {
  return prisma.agentWallet.count({ where: { agentId } });
}

/** Check if agent can create one more wallet (count < maxAllowed). */
export async function canCreateWallet(agentId: string): Promise<{
  allowed: boolean;
  current: number;
  max: number;
}> {
  const [current, max] = await Promise.all([
    countAgentWallets(agentId),
    getAgentMaxWalletsAllowed(agentId),
  ]);
  return { allowed: current < max, current, max };
}
