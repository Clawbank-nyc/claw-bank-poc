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

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  initialPrompt: z.string().optional(),
  nodes: z.array(nodeSchema).optional(),
  edges: z.array(edgeSchema).optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const { id } = await params;
  const row = await prisma.savedWorkflow.findUnique({ where: { id } });
  if (!row || row.ownerId !== session.prismaUser.id) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }
  return NextResponse.json(row);
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const body = parsed.data;
  const row = await prisma.savedWorkflow.update({
    where: { id: params.id },
    data: {
      name: body.name,
      initialPrompt: body.initialPrompt,
      nodes: body.nodes ? JSON.stringify(body.nodes) : undefined,
      edges: body.edges ? JSON.stringify(body.edges) : undefined,
    },
  });
  return NextResponse.json(row);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const { id } = await params;
  const existing = await prisma.savedWorkflow.findUnique({ where: { id } });
  if (!existing || existing.ownerId !== session.prismaUser.id) {
    return NextResponse.json({ error: "Workflow not found" }, { status: 404 });
  }
  await prisma.savedWorkflow.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
