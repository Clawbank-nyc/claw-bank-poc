/** RPC URL for browser wallets (must match server `SOLANA_RPC_URL` cluster). */
export function getPublicSolanaRpcUrl(): string {
  return (
    process.env.NEXT_PUBLIC_SOLANA_RPC_URL ||
    process.env.SOLANA_RPC_URL ||
    "https://api.devnet.solana.com"
  );
}
