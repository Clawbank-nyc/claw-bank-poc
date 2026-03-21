const LINK_PREFIX = "Clawbank: link Solana wallet to user ";
const EXPIRES_LINE = /^Expires: (.+)$/m;
const USER_LINE = /^User: (.+)$/m;

const MAX_MESSAGE_AGE_MS = 15 * 60 * 1000;

export function buildWalletLinkMessage(userId: string): string {
  const nonce = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + MAX_MESSAGE_AGE_MS).toISOString();
  return `${LINK_PREFIX}${userId}\nUser: ${userId}\nNonce: ${nonce}\nExpires: ${expiresAt}`;
}

export function parseWalletLinkMessage(message: string): {
  userId: string;
  expiresAt: Date;
} | null {
  if (!message.startsWith(LINK_PREFIX)) return null;
  const userM = message.match(USER_LINE);
  const expM = message.match(EXPIRES_LINE);
  if (!userM?.[1] || !expM?.[1]) return null;
  const userId = userM[1].trim();
  const expiresAt = new Date(expM[1].trim());
  if (Number.isNaN(expiresAt.getTime())) return null;
  return { userId, expiresAt };
}

export function isWalletLinkMessageFresh(expiresAt: Date, now = Date.now()): boolean {
  return expiresAt.getTime() > now;
}
