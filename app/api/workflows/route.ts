import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

const nodeSchema = z.object({
  id: z.string(),
  agentId: z.string(),
  initialPrompt: z.string().optional(),
});

const edgeSchema = z.object({
  source: z.string(),
  target: z.string(),
});

const createSchema = z.object({
  name: z.string().min(1),
  ownerId: z.string().optional(),
  initialPrompt: z.string(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export async function GET(req: NextRequest) {
  const ownerId = req.nextUrl.searchParams.get("ownerId");
  const workflows = await prisma.savedWorkflow.findMany({
    where: ownerId ? { ownerId } : undefined,
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(workflows);
}

export async function POST(req: NextRequest) {
  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { name, ownerId, initialPrompt, nodes, edges } = parsed.data;
  const row = await prisma.savedWorkflow.create({
    data: {
      name,
      ownerId: ownerId || null,
      initialPrompt,
      nodes: JSON.stringify(nodes),
      edges: JSON.stringify(edges),
    },
  });
  return NextResponse.json(row);
}
