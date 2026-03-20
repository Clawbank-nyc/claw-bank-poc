import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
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
  initialPrompt: z.string(),
  nodes: z.array(nodeSchema),
  edges: z.array(edgeSchema),
});

export async function GET(_req: NextRequest) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const workflows = await prisma.savedWorkflow.findMany({
    where: { ownerId: session.prismaUser.id },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(workflows);
}

export async function POST(req: NextRequest) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { name, initialPrompt, nodes, edges } = parsed.data;
  const row = await prisma.savedWorkflow.create({
    data: {
      name,
      ownerId: session.prismaUser.id,
      initialPrompt,
      nodes: JSON.stringify(nodes),
      edges: JSON.stringify(edges),
    },
  });
  return NextResponse.json(row);
}
