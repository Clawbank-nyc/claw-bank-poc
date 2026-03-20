import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
import { z } from "zod";

const body = z.object({
  agentId: z.string(),
  updateNotes: z.string().min(1, "Update notes are required when publishing"),
  isFree: z.boolean(),
  pricePerRequest: z.coerce.number().min(0),
  pricePer1kInput: z.coerce.number().min(0),
  pricePer1kOutput: z.coerce.number().min(0),
  estimatedBaseCost: z.coerce.number().min(0).optional(),
  pricingModel: z.unknown().optional(),
});

/** Publish creates a new immutable marketplace version from the current agent draft. */
export async function POST(req: NextRequest) {
  try {
    const session = await getPrismaUserFromSession();
    if (!session.ok) return session.response;

    const parsed = body.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }
    const agent = await prisma.agent.findUnique({
      where: { id: parsed.data.agentId },
    });
    if (!agent || agent.ownerId !== session.prismaUser.id) {
      return NextResponse.json({ error: "Agent not found" }, { status: 404 });
    }

    const lastVersion = await prisma.agentVersion.findFirst({
      where: { agentId: agent.id },
      orderBy: { version: "desc" },
    });
    const nextVersion = (lastVersion?.version ?? 0) + 1;
    const now = new Date();

    const newVersion = await prisma.agentVersion.create({
      data: {
        agentId: agent.id,
        version: nextVersion,
        name: `v${nextVersion}`,
        systemPrompt: agent.systemPrompt,
        workflow: agent.workflow,
        config: agent.config,
        publishedAt: now,
        updateNotes: parsed.data.updateNotes,
      },
    });

    const listing = await prisma.marketplaceListing.upsert({
      where: { agentId: parsed.data.agentId },
      update: {
        isFree: parsed.data.isFree,
        pricePerRequest: parsed.data.pricePerRequest,
        pricePer1kInput: parsed.data.pricePer1kInput,
        pricePer1kOutput: parsed.data.pricePer1kOutput,
        estimatedBaseCost: parsed.data.estimatedBaseCost ?? 0,
        pricingModel:
          parsed.data.pricingModel == null
            ? null
            : JSON.stringify(parsed.data.pricingModel),
        activeVersion: newVersion.version,
      },
      create: {
        agentId: parsed.data.agentId,
        isFree: parsed.data.isFree,
        pricePerRequest: parsed.data.pricePerRequest,
        pricePer1kInput: parsed.data.pricePer1kInput,
        pricePer1kOutput: parsed.data.pricePer1kOutput,
        estimatedBaseCost: parsed.data.estimatedBaseCost ?? 0,
        pricingModel:
          parsed.data.pricingModel == null
            ? null
            : JSON.stringify(parsed.data.pricingModel),
        activeVersion: newVersion.version,
      },
    });
    return NextResponse.json({
      listing,
      version: {
        version: newVersion.version,
        publishedAt: newVersion.publishedAt,
        updateNotes: newVersion.updateNotes,
      },
    });
  } catch (e) {
    console.error("[marketplace/publish]", e);
    return NextResponse.json(
      {
        error: "Publish failed",
        message: e instanceof Error ? e.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
