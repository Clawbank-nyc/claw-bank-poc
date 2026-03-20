import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionAndOwnedAgent } from "@/lib/auth/prisma-user";
import { z } from "zod";

const createBody = z.object({
  name: z.string().min(1),
  systemPrompt: z.string().min(1),
  workflow: z.string(),
  config: z.record(z.unknown()).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const versions = await prisma.agentVersion.findMany({
    where: { agentId: id },
    orderBy: { version: "desc" },
  });
  return NextResponse.json(versions);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gate = await requireSessionAndOwnedAgent(id);
  if (!gate.ok) return gate.response;

  const body = await req.json();
  const parsed = createBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const last = await prisma.agentVersion.findFirst({
    where: { agentId: id },
    orderBy: { version: "desc" },
  });
  const nextVersion = (last?.version ?? 0) + 1;
  const configStr =
    parsed.data.config != null ? JSON.stringify(parsed.data.config) : null;
  const version = await prisma.agentVersion.create({
    data: {
      agentId: id,
      version: nextVersion,
      name: parsed.data.name,
      systemPrompt: parsed.data.systemPrompt,
      workflow: parsed.data.workflow,
      config: configStr,
    },
  });
  return NextResponse.json(version);
}
