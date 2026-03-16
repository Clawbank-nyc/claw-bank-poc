"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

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
    fetch("/api/marketplace")
      .then((r) => r.json())
      .then(setListings)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-400">Loading marketplace…</div>
    );
  }

  return (
    <div>
      <h1 className="text-3xl font-bold mb-2">Agent Marketplace</h1>
      <p className="text-slate-400 mb-8">
        Discover and use AI agents. Run them in-app or connect agent-to-agent.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map((l) => (
          <div key={l.id} className="card hover:border-claw-accent/50 transition">
            <h3 className="font-semibold text-lg">{l.agent.name}</h3>
            <p className="text-slate-400 text-sm mt-1 line-clamp-2">
              {l.agent.description || "No description"}
            </p>
            <p className="text-slate-500 text-xs mt-2">by {l.agent.owner.name}</p>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <span className="text-claw-accent font-medium block">
                  {l.isFree ? "Free" : `$${l.pricePerRequest}/req + context`}
                </span>
                {!l.isFree && (
                  <span className="text-xs text-term-muted">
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
        <div className="card text-center text-slate-400 py-12">
          No agents in the marketplace yet.{" "}
          <Link href="/agents/new" className="text-claw-accent hover:underline">
            Create one
          </Link>
          .
        </div>
      )}
    </div>
  );
}
