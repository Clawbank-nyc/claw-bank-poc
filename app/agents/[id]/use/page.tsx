"use client";

import { useParams } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";

type Agent = {
  id: string;
  name: string;
  description: string | null;
};

type Message = {
  role: "user" | "assistant";
  content: string;
  tokens?: { input: number; output: number };
};

export default function UseAgentPage() {
  const params = useParams();
  const id = params.id as string;
  const [agent, setAgent] = useState<Agent | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/agents/${id}`)
      .then((r) => r.json())
      .then((data) => (data.error ? null : setAgent(data)));
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    setLoading(true);
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agentId: id,
          message: userMsg,
          consumerId: "current-user",
          consumerType: "user",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: data.response,
          tokens: { input: data.inputTokens, output: data.outputTokens },
        },
      ]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content: `Error: ${err instanceof Error ? err.message : "Unknown"}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  if (!agent) return <div className="text-slate-400">Loading…</div>;

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      <div className="flex items-center gap-4 mb-4">
        <Link href="/" className="text-slate-400 hover:text-white">
          ← Marketplace
        </Link>
        <h1 className="text-2xl font-bold">{agent.name}</h1>
        {agent.description && (
          <span className="text-slate-400 text-sm">{agent.description}</span>
        )}
      </div>
      <div className="card flex-1 flex flex-col min-h-0">
        <div className="flex-1 overflow-y-auto space-y-4 mb-4">
          {messages.length === 0 && (
            <p className="text-slate-500 text-center py-8">
              Send a message to run this agent.
            </p>
          )}
          {messages.map((msg, i) => (
            <div
              key={i}
              className={
                msg.role === "user"
                  ? "text-right"
                  : "text-left"
              }
            >
              <span
                className={
                  msg.role === "user"
                    ? "inline-block px-4 py-2 rounded-lg bg-claw-accent/20 text-claw-accent"
                    : "inline-block px-4 py-2 rounded-lg bg-claw-card text-slate-200"
                }
              >
                {msg.content}
              </span>
              {msg.tokens && (
                <p className="text-xs text-slate-500 mt-1">
                  {msg.tokens.input} in / {msg.tokens.output} out tokens
                </p>
              )}
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className="flex gap-2"
        >
          <input
            className="input flex-1"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message..."
            disabled={loading}
          />
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? "…" : "Send"}
          </button>
        </form>
      </div>
    </div>
  );
}
