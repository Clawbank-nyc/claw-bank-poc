import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { createAgentWalletsBulk } from "@/lib/solana";
import { mergeConfig, type AgentConfig } from "@/lib/agent-config";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
import { z } from "zod";

const createBody = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  systemPrompt: z.string().min(1),
  workflow: z.string(), // JSON
  config: z.record(z.unknown()).nullable().optional(), // full AgentConfig as object
});

export async function GET() {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const agents = await prisma.agent.findMany({
    where: { ownerId: session.prismaUser.id },
    include: { listing: true, owner: { select: { name: true, email: true } } },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(agents);
}

export async function POST(req: NextRequest) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const body = await req.json();
  const parsed = createBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const { name, description, systemPrompt, workflow, config: configInput } = parsed.data;
  const ownerId = session.prismaUser.id;
  const fullConfig = mergeConfig((configInput ?? null) as Partial<AgentConfig> | null);
  const configStr = configInput != null ? JSON.stringify(fullConfig) : JSON.stringify(fullConfig);

  const agent = await prisma.agent.create({
    data: {
      name,
      description: description ?? null,
      systemPrompt,
      workflow,
      config: configStr,
      ownerId,
    },
  });
  await prisma.agentVersion.create({
    data: {
      agentId: agent.id,
      version: 1,
      name: "v1",
      systemPrompt,
      workflow,
      config: configStr,
    },
  });

  // Auto-create wallets up to maxWalletsAllowed (no limit check for new agent)
  const maxWallets = Math.max(1, Math.min(fullConfig.wallet.maxWalletsAllowed, 20));
  const wallets = await createAgentWalletsBulk(agent.id, maxWallets);
  if (wallets.length > 0) {
    const firstId = wallets[0].id;
    const updatedConfig: AgentConfig = {
      ...fullConfig,
      wallet: {
        ...fullConfig.wallet,
        primaryWalletId: firstId,
        revenueSplit: [{ walletId: firstId, percentage: 100 }],
        expenseWalletOrder: wallets.map((w) => w.id),
      },
    };
    await prisma.agent.update({
      where: { id: agent.id },
      data: { config: JSON.stringify(updatedConfig) },
    });
  }

  return NextResponse.json(agent);
}
