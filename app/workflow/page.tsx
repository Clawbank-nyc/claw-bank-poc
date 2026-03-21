"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { backendFetch } from "@/lib/backend-api";

type SavedWorkflow = {
  id: string;
  name: string;
  initialPrompt: string;
  nodes: string;
  edges: string;
  updatedAt: string;
};

export default function WorkflowListPage() {
  const [workflows, setWorkflows] = useState<SavedWorkflow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    backendFetch("/workflows")
      .then((r) => r.json())
      .then((list) => {
        setWorkflows(Array.isArray(list) ? list : []);
      })
      .catch(() => setWorkflows([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="text-center py-12 text-slate-400">Loading workflows…</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-3xl font-bold">Workflows</h1>
        <Link href="/workflow/new" className="btn btn-primary">
          New workflow
        </Link>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {workflows.map((w) => (
          <Link
            key={w.id}
            href={`/workflow/${w.id}`}
            className="card hover:border-claw-accent/50 transition block no-underline hover:no-underline"
          >
            <h3 className="font-semibold text-lg">{w.name}</h3>
            <p className="text-slate-400 text-sm mt-1 line-clamp-2">
              {w.initialPrompt || "No prompt"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 items-center">
              <span className="text-xs text-slate-500">
                Updated {new Date(w.updatedAt).toLocaleDateString()}
              </span>
            </div>
          </Link>
        ))}
      </div>
      {workflows.length === 0 && (
        <div className="card text-center text-slate-400 py-12">
          You have no workflows.{" "}
          <Link href="/workflow/new" className="text-claw-accent hover:underline">
            Create your first workflow
          </Link>
          .
        </div>
      )}
    </div>
  );
}
