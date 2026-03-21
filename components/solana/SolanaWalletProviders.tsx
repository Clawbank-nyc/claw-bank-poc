"use client";

import type { WalletAdapter } from "@solana/wallet-adapter-base";
import { useMemo, type ComponentType, type ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";
import { getPublicSolanaRpcUrl } from "@/lib/public-solana-rpc";

import "@solana/wallet-adapter-react-ui/styles.css";

/** Wallet adapter types target newer React; cast for React 18 + @types/react 18. */
type ConnProps = { endpoint: string; children?: ReactNode };
const ConnectionProviderCompat = ConnectionProvider as unknown as ComponentType<ConnProps>;
const WalletProviderCompat = WalletProvider as unknown as ComponentType<{
  wallets: WalletAdapter[];
  autoConnect?: boolean;
  children?: ReactNode;
}>;
const WalletModalProviderCompat = WalletModalProvider as unknown as ComponentType<{
  children?: ReactNode;
}>;

export function SolanaWalletProviders({ children }: { children: React.ReactNode }) {
  const endpoint = getPublicSolanaRpcUrl();
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProviderCompat endpoint={endpoint}>
      <WalletProviderCompat wallets={wallets} autoConnect>
        <WalletModalProviderCompat>{children}</WalletModalProviderCompat>
      </WalletProviderCompat>
    </ConnectionProviderCompat>
  );
}
