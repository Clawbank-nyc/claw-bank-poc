import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrismaUserFromSession } from "@/lib/auth/prisma-user";
import { prisma } from "@/lib/db";
import { verifySolanaOffchainMessageSignature } from "@/lib/solana-sign-message";
import {
  isWalletLinkMessageFresh,
  parseWalletLinkMessage,
} from "@/lib/wallet-link-message";
import { PublicKey } from "@solana/web3.js";

const bodySchema = z.object({
  publicKey: z.string().min(32).max(64),
  message: z.string().min(10),
  /** Base64-encoded 64-byte ed25519 signature */
  signatureBase64: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const session = await getPrismaUserFromSession();
  if (!session.ok) return session.response;

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const { publicKey, message, signatureBase64 } = parsed.data;

  try {
    new PublicKey(publicKey);
  } catch {
    return NextResponse.json({ error: "Invalid public key" }, { status: 400 });
  }

  const parsedMsg = parseWalletLinkMessage(message);
  if (!parsedMsg) {
    return NextResponse.json({ error: "Invalid link message" }, { status: 400 });
  }
  if (parsedMsg.userId !== session.prismaUser.id) {
    return NextResponse.json(
      { error: "Message does not match signed-in user" },
      { status: 403 }
    );
  }
  if (!isWalletLinkMessageFresh(parsedMsg.expiresAt)) {
    return NextResponse.json({ error: "Link message expired; request a new one" }, { status: 400 });
  }

  let signature: Uint8Array;
  try {
    signature = Uint8Array.from(Buffer.from(signatureBase64, "base64"));
  } catch {
    return NextResponse.json({ error: "Invalid signature encoding" }, { status: 400 });
  }
  if (signature.length !== 64) {
    return NextResponse.json({ error: "Invalid signature length" }, { status: 400 });
  }

  const ok = verifySolanaOffchainMessageSignature({
    messageUtf8: message,
    signature,
    publicKeyBase58: publicKey,
  });
  if (!ok) {
    return NextResponse.json({ error: "Signature verification failed" }, { status: 400 });
  }

  const existing = await prisma.user.findFirst({
    where: {
      linkedSolanaPublicKey: publicKey,
      NOT: { id: session.prismaUser.id },
    },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: "This Solana address is already linked to another account" },
      { status: 409 }
    );
  }

  await prisma.user.update({
    where: { id: session.prismaUser.id },
    data: {
      linkedSolanaPublicKey: publicKey,
      linkedWalletVerifiedAt: new Date(),
    },
  });

  return NextResponse.json({
    linkedSolanaPublicKey: publicKey,
    linkedWalletVerifiedAt: new Date().toISOString(),
  });
}
