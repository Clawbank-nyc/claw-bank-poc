import {
  Keypair,
  Connection,
  PublicKey,
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
} from "@solana/web3.js";
import bs58 from "bs58";
import { prisma } from "./db";
import { canCreateWallet } from "./agent-wallet-limit";

const SOLANA_RPC =
  process.env.SOLANA_RPC_URL || "https://api.devnet.solana.com";

export function getConnection() {
  return new Connection(SOLANA_RPC);
}

export function createKeypair(): { publicKey: string; secretKey: string } {
  const keypair = Keypair.generate();
  return {
    publicKey: keypair.publicKey.toBase58(),
    secretKey: bs58.encode(keypair.secretKey),
  };
}

/** Get first wallet for agent (by createdAt). Used for transfers. */
async function getFirstWallet(agentId: string) {
  return prisma.agentWallet.findFirst({
    where: { agentId },
    orderBy: { createdAt: "asc" },
  });
}

/** Create multiple wallets for a new agent (no limit check). Used only during agent creation. */
export async function createAgentWalletsBulk(
  agentId: string,
  count: number
): Promise<{ id: string; publicKey: string; label: string }[]> {
  if (count < 1) return [];
  const created: { id: string; publicKey: string; label: string }[] = [];
  const labels = count === 1 ? ["Primary"] : ["Primary", ...Array.from({ length: count - 1 }, (_, i) => `Wallet ${i + 2}`)];
  for (let i = 0; i < count; i++) {
    const { publicKey, secretKey } = createKeypair();
    const w = await prisma.agentWallet.create({
      data: {
        agentId,
        label: labels[i] ?? `Wallet ${i + 1}`,
        publicKey,
        secretKey,
      },
    });
    created.push({ id: w.id, publicKey: w.publicKey, label: w.label ?? labels[i] ?? "" });
  }
  return created;
}

/** Create a new wallet for the agent. Enforces maxWalletsAllowed from agent config. */
export async function createAgentWallet(
  agentId: string,
  options?: { userId?: string; label?: string }
): Promise<{ publicKey: string; secretKey: string; id: string }> {
  const { allowed, current, max } = await canCreateWallet(agentId);
  if (!allowed) {
    throw new Error(
      `Wallet limit reached: ${current}/${max} wallets. Increase "Max wallets allowed" in agent config to create more.`
    );
  }
  const { publicKey, secretKey } = createKeypair();
  const w = await prisma.agentWallet.create({
    data: {
      agentId,
      userId: options?.userId ?? null,
      label: options?.label ?? null,
      publicKey,
      secretKey,
    },
  });
  return { publicKey, secretKey, id: w.id };
}

/** Get or create the first wallet (for backward compat). Enforces limit when creating. */
export async function getOrCreateAgentWallet(
  agentId: string,
  userId?: string
): Promise<{ publicKey: string; secretKey: string }> {
  const existing = await getFirstWallet(agentId);
  if (existing) {
    return {
      publicKey: existing.publicKey,
      secretKey: existing.secretKey,
    };
  }
  const created = await createAgentWallet(agentId, { userId });
  return { publicKey: created.publicKey, secretKey: created.secretKey };
}

export async function getAgentWalletKeypair(agentId: string): Promise<Keypair | null> {
  const w = await getFirstWallet(agentId);
  if (!w) return null;
  const secret = bs58.decode(w.secretKey);
  return Keypair.fromSecretKey(secret);
}

export async function getBalance(publicKeyBase58: string): Promise<number> {
  const conn = getConnection();
  const pk = new PublicKey(publicKeyBase58);
  const balance = await conn.getBalance(pk);
  return balance / LAMPORTS_PER_SOL;
}

export async function listAgentWallets(agentId: string) {
  return prisma.agentWallet.findMany({
    where: { agentId },
    orderBy: { createdAt: "asc" },
    select: { id: true, publicKey: true, label: true, createdAt: true },
  });
}

export async function transferBetweenAgents(
  fromAgentId: string,
  toAgentId: string,
  amountLamports: number
): Promise<{ signature: string }> {
  const fromKp = await getAgentWalletKeypair(fromAgentId);
  const toWallet = await getFirstWallet(toAgentId);
  if (!fromKp || !toWallet) {
    throw new Error("Missing wallet for from or to agent");
  }
  const conn = getConnection();
  const toPk = new PublicKey(toWallet.publicKey);
  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: fromKp.publicKey,
      toPubkey: toPk,
      lamports: amountLamports,
    })
  );
  const { blockhash } = await conn.getLatestBlockhash();
  tx.recentBlockhash = blockhash;
  tx.feePayer = fromKp.publicKey;
  tx.sign(fromKp);
  const sig = await conn.sendRawTransaction(tx.serialize());
  await conn.confirmTransaction(sig);
  await prisma.transfer.create({
    data: {
      fromAgentId,
      toAgentId,
      amountLamports: BigInt(amountLamports),
      signature: sig,
    },
  });
  return { signature: sig };
}
