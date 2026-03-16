"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";

type Version = {
  id: string;
  version: number;
  name: string;
  systemPrompt: string;
  workflow: string;
  createdAt: string;
};

export default function AgentVersionsPage() {
  const params = useParams();
  const id = params.id as string;
  const router = useRouter();
  const [versions, setVersions] = useState<Version[]>([]);
  const [loading, setLoading] = useState(true);
  const [newName, setNewName] = useState("");
  const [newPrompt, setNewPrompt] = useState("");
  const [newWorkflow, setNewWorkflow] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetch(`/api/agents/${id}/versions`)
      .then((r) => r.json())
      .then(setVersions)
      .finally(() => setLoading(false));
  }, [id]);

  async function createVersion(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newPrompt.trim() || !newWorkflow.trim()) return;
    setCreating(true);
    try {
      await fetch(`/api/agents/${id}/versions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          systemPrompt: newPrompt,
          workflow: newWorkflow,
        }),
      });
      const list = await fetch(`/api/agents/${id}/versions`).then((r) => r.json());
      setVersions(list);
      setNewName("");
      setNewPrompt("");
      setNewWorkflow("");
    } finally {
      setCreating(false);
    }
  }

  if (loading) return <div className="text-slate-400">Loading…</div>;

  return (
    <div>
      <div className="flex items-center gap-4 mb-8">
        <Link href={`/agents/${id}`} className="text-slate-400 hover:text-white">
          ← Agent
        </Link>
        <h1 className="text-3xl font-bold">Versions</h1>
      </div>
      <div className="card mb-8">
        <h2 className="font-semibold mb-4">New version</h2>
        <form onSubmit={createVersion} className="space-y-3">
          <input
            className="input max-w-xs"
            placeholder="Version name (e.g. v2)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <textarea
            className="input min-h-[60px] text-sm"
            placeholder="System prompt"
            value={newPrompt}
            onChange={(e) => setNewPrompt(e.target.value)}
            required
          />
          <textarea
            className="input min-h-[100px] font-mono text-sm"
            placeholder='Workflow JSON'
            value={newWorkflow}
            onChange={(e) => setNewWorkflow(e.target.value)}
            required
          />
          <button type="submit" className="btn btn-primary" disabled={creating}>
            {creating ? "Creating…" : "Create version"}
          </button>
        </form>
      </div>
      <ul className="space-y-3">
        {versions.map((v) => (
          <li key={v.id} className="card flex items-center justify-between">
            <div>
              <span className="font-medium">{v.name}</span>
              <span className="text-slate-500 ml-2">#{v.version}</span>
              <p className="text-slate-400 text-sm mt-1">
                {new Date(v.createdAt).toLocaleString()}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
