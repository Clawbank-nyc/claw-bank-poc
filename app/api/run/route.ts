import { NextRequest, NextResponse } from "next/server";
import { executeAgent } from "@/lib/agent-execution";
import {
  getAgentWithAccessForUser,
  getPrismaUserFromSession,
} from "@/lib/auth/prisma-user";
import { z } from "zod";

const body = z.object({
  agentId: z.string(),
  version: z.number().int().min(0).optional(),
  message: z.string(),
  consumerId: z.string(),
  consumerType: z.enum(["user", "agent"]),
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

  const access = await getAgentWithAccessForUser(
    parsed.data.agentId,
    session.prismaUser.id
  );
  if (!access.ok) return access.response;

  try {
    const result = await executeAgent(
      parsed.data.agentId,
      parsed.data.version ?? 0,
      { message: parsed.data.message },
      {
        id: parsed.data.consumerId,
        type: parsed.data.consumerType,
      }
    );
    return NextResponse.json(result);
  } catch (e) {
    const message = e instanceof Error ? e.message : "Execution failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
