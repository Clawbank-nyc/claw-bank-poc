import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  getAgentWithAccessForUser,
  getPrismaUserFromSession,
  requireSessionAndOwnedAgent,
} from "@/lib/auth/prisma-user";
import { z } from "zod";

const updateBody = z.object({
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  systemPrompt: z.string().optional(),
  workflow: z.string().optional(),
  config: z.record(z.unknown()).nullable().optional(),
});

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const access = await getAgentWithAccessForUser(id, session.prismaUser.id);
  if (!access.ok) return access.response;

  if (access.access === "owner") {
    const agent = await prisma.agent.findUnique({
      where: { id },
      include: {
        listing: true,
        versions: { orderBy: { version: "desc" } },
        owner: { select: { name: true, email: true } },
      },
    });
    return NextResponse.json(agent);
  }

  const a = access.agent;
  return NextResponse.json({
    id: a.id,
    name: a.name,
    description: a.description,
    listing: a.listing
      ? {
          id: a.listing.id,
          isFree: a.listing.isFree,
          pricePerRequest: a.listing.pricePerRequest,
          pricePer1kInput: a.listing.pricePer1kInput,
          pricePer1kOutput: a.listing.pricePer1kOutput,
          estimatedBaseCost: a.listing.estimatedBaseCost,
          activeVersion: a.listing.activeVersion,
        }
      : null,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gate = await requireSessionAndOwnedAgent(id);
  if (!gate.ok) return gate.response;

  const body = await req.json();
  const parsed = updateBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const { config: configObj, ...rest } = parsed.data;
  const agent = await prisma.agent.update({
    where: { id },
    data: {
      ...rest,
      ...(configObj !== undefined && {
        config: configObj == null ? null : JSON.stringify(configObj),
      }),
    },
  });
  return NextResponse.json(agent);
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gate = await requireSessionAndOwnedAgent(id);
  if (!gate.ok) return gate.response;
  await prisma.agent.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
