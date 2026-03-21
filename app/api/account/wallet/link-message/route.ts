import { NextResponse } from "next/server";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
import { buildWalletLinkMessage } from "@/lib/wallet-link-message";

/** Returns a short-lived message the user must sign with their Solana wallet to prove control. */
export async function GET() {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const message = buildWalletLinkMessage(session.prismaUser.id);
  return NextResponse.json({ message });
}
