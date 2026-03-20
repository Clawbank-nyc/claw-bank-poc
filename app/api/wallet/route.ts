import { NextRequest, NextResponse } from "next/server";
import { createAgentWallet, getBalance, listAgentWallets } from "@/lib/solana";
import { canCreateWallet } from "@/lib/agent-wallet-limit";
import {
  getAgentOwnedBy,
  getPrismaUserFromSession,
} from "@/lib/auth/prisma-user";
import { z } from "zod";

const createBody = z.object({
  agentId: z.string(),
  label: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await getPrismaUserFromSession();
  if (!auth.ok) return auth.response;

  const parsed = createBody.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }
  const gate = await getAgentOwnedBy(parsed.data.agentId, auth.prismaUser.id);
  if (!gate.ok) return gate.response;

  try {
    const wallet = await createAgentWallet(parsed.data.agentId, {
      userId: auth.prismaUser.id,
      label: parsed.data.label,
    });
    const balance = await getBalance(wallet.publicKey);
    const { current, max } = await canCreateWallet(parsed.data.agentId);
    return NextResponse.json({
      id: wallet.id,
      publicKey: wallet.publicKey,
      balanceSol: balance,
      secretKey: wallet.secretKey, // MVP: dev only; in prod never expose
      walletsUsed: current,
      maxWalletsAllowed: max,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to create wallet";
    return NextResponse.json(
      { error: message },
      { status: 403 }
    );
  }
}

/** GET ?agentId=... → list wallets + limit. GET ?publicKey=... → balance only. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const agentId = url.searchParams.get("agentId");
  const publicKey = url.searchParams.get("publicKey");

  if (agentId) {
    const session = await getPrismaUserFromSession();
    if (!session.ok) return session.response;
    const gate = await getAgentOwnedBy(agentId, session.prismaUser.id);
    if (!gate.ok) return gate.response;

    const [wallets, limit] = await Promise.all([
      listAgentWallets(agentId),
      canCreateWallet(agentId),
    ]);
    const withBalances = await Promise.all(
      wallets.map(async (w) => ({
        ...w,
        balanceSol: await getBalance(w.publicKey),
      }))
    );
    return NextResponse.json({
      wallets: withBalances,
      current: limit.current,
      maxWalletsAllowed: limit.max,
      canCreateMore: limit.allowed,
    });
  }

  if (publicKey) {
    const balance = await getBalance(publicKey);
    return NextResponse.json({ publicKey, balanceSol: balance });
  }

  return NextResponse.json(
    { error: "Provide agentId or publicKey" },
    { status: 400 }
  );
}
