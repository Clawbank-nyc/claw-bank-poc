import { NextRequest, NextResponse } from "next/server";
import { runGraph } from "@/lib/graph-run";
import {
  ensureAllAgentsOwned,
  getPrismaUserFromSession,
} from "@/lib/auth/prisma-user";
import { z } from "zod";

const body = z.object({
  nodes: z.array(z.object({ id: z.string(), agentId: z.string() })),
  edges: z.array(z.object({ source: z.string(), target: z.string() })),
  initialPrompt: z.string(),
  nodePrompts: z.record(z.string(), z.string()).optional(),
  consumerId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const owned = await ensureAllAgentsOwned(
    session.prismaUser.id,
    parsed.data.nodes.map((n) => n.agentId)
  );
  if (!owned.ok) return owned.response;

  try {
    const result = await runGraph(
      parsed.data.nodes,
      parsed.data.edges,
      parsed.data.initialPrompt,
      parsed.data.consumerId,
      parsed.data.nodePrompts
    );
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Workflow run failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
