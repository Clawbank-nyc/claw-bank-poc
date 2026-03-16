import { NextRequest, NextResponse } from "next/server";
import { transferBetweenAgents } from "@/lib/solana";
import { z } from "zod";

const body = z.object({
  fromAgentId: z.string(),
  toAgentId: z.string(),
  amountLamports: z.number().int().positive(),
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
    const { signature } = await transferBetweenAgents(
      parsed.data.fromAgentId,
      parsed.data.toAgentId,
      parsed.data.amountLamports
    );
    return NextResponse.json({ signature });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Transfer failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
