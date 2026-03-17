import { NextRequest, NextResponse } from "next/server";
import { runGraph } from "@/lib/graph-run";
import { z } from "zod";

const body = z.object({
  nodes: z.array(z.object({ id: z.string(), agentId: z.string() })),
  edges: z.array(z.object({ source: z.string(), target: z.string() })),
  initialPrompt: z.string(),
  nodePrompts: z.record(z.string(), z.string()).optional(),
  consumerId: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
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
