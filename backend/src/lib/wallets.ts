import { Keypair } from '@solana/web3.js';
import * as bs58 from 'bs58';
import type { PrismaService } from '../prisma/prisma.service';

export function createKeypair(): { publicKey: string; secretKey: string } {
  const keypair = Keypair.generate();
  return {
    publicKey: keypair.publicKey.toBase58(),
    secretKey: bs58.encode(keypair.secretKey),
  };
}

export async function createAgentWalletsBulk(
  prisma: PrismaService,
  agentId: string,
  count: number,
): Promise<{ id: string; publicKey: string; label: string }[]> {
  if (count < 1) return [];
  const created: { id: string; publicKey: string; label: string }[] = [];
  const labels =
    count === 1
      ? ['Primary']
      : ['Primary', ...Array.from({ length: count - 1 }, (_, i) => `Wallet ${i + 2}`)];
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
    created.push({
      id: w.id,
      publicKey: w.publicKey,
      label: w.label ?? labels[i] ?? '',
    });
  }
  return created;
}
