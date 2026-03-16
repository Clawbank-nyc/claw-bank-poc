import { prisma } from "./db";
import type { CollaborationConfig } from "./agent-config";
import type { MarketplaceSelectionFactor } from "./agent-config";

type ListingWithAgent = {
  agentId: string;
  pricePerRequest: number;
  estimatedBaseCost: number;
  rating: number | null;
  reviewCount: number | null;
  agent: { name: string; description: string | null };
};

/**
 * Returns marketplace agent IDs ordered by the collaboration config's criteria.
 * Excludes the caller agent. Used when discoveryMode is "marketplace" or "both"
 * and a workflow step calls "marketplace" or needs a discovered collaborator.
 */
export async function getBestCollaboratorsFromMarketplace(
  callerAgentId: string,
  collaboration: CollaborationConfig,
  options?: { limit?: number; taskHint?: string }
): Promise<string[]> {
  const limit = options?.limit ?? 10;
  const order = collaboration.marketplaceCriteriaOrder?.length
    ? collaboration.marketplaceCriteriaOrder
    : (["price", "relevance"] as MarketplaceSelectionFactor[]);

  const listings = await prisma.marketplaceListing.findMany({
    where: { agentId: { not: callerAgentId } },
    include: {
      agent: {
        select: { name: true, description: true },
      },
    },
  });

  const withNums: ListingWithAgent[] = listings.map((l) => ({
    agentId: l.agentId,
    pricePerRequest: l.pricePerRequest,
    estimatedBaseCost: l.estimatedBaseCost,
    rating: l.rating ?? 0,
    reviewCount: l.reviewCount ?? 0,
    agent: l.agent,
  }));

  const relevanceHint = (options?.taskHint ?? "").toLowerCase();

  function compare(a: ListingWithAgent, b: ListingWithAgent): number {
    for (const factor of order) {
      if (factor === "custom") continue; // custom is descriptive only; no sort key
      let cmp = 0;
      switch (factor) {
        case "price":
          cmp = a.pricePerRequest - b.pricePerRequest || a.estimatedBaseCost - b.estimatedBaseCost;
          break;
        case "rating":
          cmp = (b.rating ?? 0) - (a.rating ?? 0); // higher first
          break;
        case "reviews":
          cmp = (b.reviewCount ?? 0) - (a.reviewCount ?? 0); // more first
          break;
        case "relevance":
          const aText = `${a.agent.name} ${a.agent.description ?? ""}`.toLowerCase();
          const bText = `${b.agent.name} ${b.agent.description ?? ""}`.toLowerCase();
          const aMatch = relevanceHint ? (aText.includes(relevanceHint) ? 1 : 0) : 0;
          const bMatch = relevanceHint ? (bText.includes(relevanceHint) ? 1 : 0) : 0;
          cmp = bMatch - aMatch || a.agent.name.localeCompare(b.agent.name);
          break;
        default:
          break;
      }
      if (cmp !== 0) return cmp;
    }
    return a.agentId.localeCompare(b.agentId);
  }

  withNums.sort(compare);
  return withNums.slice(0, limit).map((x) => x.agentId);
}

/**
 * Resolve the single agent ID to use for a call_agent step when agentId is
 * "marketplace" or empty. Uses strict list first when discoveryMode is "both".
 */
export async function resolveCollaboratorAgentId(
  callerAgentId: string,
  collaboration: CollaborationConfig,
  stepAgentId: string | undefined,
  options?: { taskHint?: string }
): Promise<string | null> {
  const useMarketplace =
    stepAgentId === "marketplace" ||
    stepAgentId === "" ||
    stepAgentId == null;

  if (!useMarketplace || !collaboration.enabled) return null;

  const mode = collaboration.discoveryMode ?? "strict";
  if (mode === "strict") return null;

  const preferred = collaboration.childAgentIds ?? [];
  if (mode === "both" && preferred.length > 0) {
    const available = await prisma.marketplaceListing.findMany({
      where: { agentId: { in: preferred, not: callerAgentId } },
      select: { agentId: true },
    });
    const availableIds = new Set(available.map((r) => r.agentId));
    const firstPreferred = preferred.find((id) => availableIds.has(id));
    if (firstPreferred) return firstPreferred;
  }

  if (mode === "marketplace" || mode === "both") {
    const ids = await getBestCollaboratorsFromMarketplace(
      callerAgentId,
      collaboration,
      { limit: 1, taskHint: options?.taskHint }
    );
    return ids[0] ?? null;
  }

  return null;
}
