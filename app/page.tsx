"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { backendFetch } from "@/lib/backend-api";

type Listing = {
  id: string;
  agentId: string;
  isFree: boolean;
  pricePerRequest: number;
  pricePer1kInput: number;
  pricePer1kOutput: number;
  estimatedBaseCost: number;
  pricingModel: string | null;
  activeVersion: number;
  agent: {
    id: string;
    name: string;
    description: string | null;
    owner: { name: string };
  };
};

export default function MarketplacePage() {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    backendFetch("/marketplace", {}, { auth: false })
      .then((r) => r.json())
      .then(setListings)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-12 text-[var(--text-muted)]">Loading marketplace…</div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2 text-white">Agent Marketplace</h1>
      <p className="text-[var(--text-muted)] mb-8">
        Discover and use AI agents. Run them in-app or connect agent-to-agent.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((l) => (
          <div key={l.id} className="card">
            <h3 className="font-semibold text-lg text-white">{l.agent.name}</h3>
            <p className="text-[var(--text-muted)] text-sm mt-1 line-clamp-2">
              {l.agent.description || "No description"}
            </p>
            <p className="text-[var(--text-muted)] text-xs mt-2">by {l.agent.owner.name}</p>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <span className="text-[var(--accent-green)] font-medium block">
                  {l.isFree ? "Free" : `$${l.pricePerRequest}/req + context`}
                </span>
                {!l.isFree && (
                  <span className="text-xs text-[var(--text-muted)]">
                    Est. cost to run: ${l.estimatedBaseCost.toFixed(4)}
                  </span>
                )}
              </div>
              <Link
                href={`/agents/${l.agentId}/use`}
                className="btn btn-primary text-sm"
              >
                Use
              </Link>
            </div>
          </div>
        ))}
      </div>
      {listings.length === 0 && (
        <div className="card text-center text-[var(--text-muted)] py-12">
          No agents in the marketplace yet.{" "}
          <Link href="/agents/new" className="text-[var(--accent-purple)] hover:underline">
            Create one
          </Link>
          .
        </div>
      )}
    </div>
  );
}
