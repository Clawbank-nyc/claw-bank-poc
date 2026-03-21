import { NextRequest, NextResponse } from "next/server";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
import { prisma } from "@/lib/db";
import {
  isPrismaSchemaDriftError,
  schemaDriftResponse,
} from "@/lib/prisma-schema-error";
import { getBalance } from "@/lib/solana";

/** Linked Solana wallet + balance for the signed-in user. */
export async function GET() {
  try {
    const session = await getPrismaUserFromSession();
    if (!session.ok) return session.response;

    const u = await prisma.user.findUnique({
      where: { id: session.prismaUser.id },
      select: {
        linkedSolanaPublicKey: true,
        linkedWalletVerifiedAt: true,
      },
    });
    if (!u) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let balanceSol: number | null = null;
    if (u.linkedSolanaPublicKey) {
      try {
        balanceSol = await getBalance(u.linkedSolanaPublicKey);
      } catch {
        balanceSol = null;
      }
    }

    return NextResponse.json({
      linkedSolanaPublicKey: u.linkedSolanaPublicKey,
      linkedWalletVerifiedAt: u.linkedWalletVerifiedAt?.toISOString() ?? null,
      balanceSol,
    });
  } catch (e) {
    if (isPrismaSchemaDriftError(e)) {
      return schemaDriftResponse();
    }
    console.error("[GET /api/account/wallet]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal server error" },
      { status: 500 }
    );
  }
}

/** Clear linked wallet. */
export async function DELETE(_req: NextRequest) {
  try {
    const session = await getPrismaUserFromSession();
    if (!session.ok) return session.response;

    await prisma.user.update({
      where: { id: session.prismaUser.id },
      data: {
        linkedSolanaPublicKey: null,
        linkedWalletVerifiedAt: null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (e) {
    if (isPrismaSchemaDriftError(e)) {
      return schemaDriftResponse();
    }
    console.error("[DELETE /api/account/wallet]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Internal server error" },
      { status: 500 }
    );
  }
}
