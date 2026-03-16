import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { z } from "zod";

const body = z.object({
  agentId: z.string(),
  isFree: z.boolean(),
  pricePerRequest: z.number().min(0),
  pricePer1kInput: z.number().min(0),
  pricePer1kOutput: z.number().min(0),
  estimatedBaseCost: z.number().min(0).optional(),
  pricingModel: z.unknown().optional(),
  activeVersion: z.number().int().min(1),
});

export async function POST(req: NextRequest) {
  const parsed = body.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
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
      activeVersion: parsed.data.activeVersion,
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
      activeVersion: parsed.data.activeVersion,
    },
  });
  return NextResponse.json(listing);
}
