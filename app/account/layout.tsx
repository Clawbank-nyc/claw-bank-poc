import { SolanaWalletProviders } from "@/components/solana/SolanaWalletProviders";

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return <SolanaWalletProviders>{children}</SolanaWalletProviders>;
}
