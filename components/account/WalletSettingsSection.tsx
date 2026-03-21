"use client";

import { useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useCallback, useEffect, useState } from "react";
import { uint8ArrayToBase64 } from "@/lib/bytes-base64";
import { getPublicSolanaRpcUrl } from "@/lib/public-solana-rpc";

type AccountWalletState = {
  linkedSolanaPublicKey: string | null;
  linkedWalletVerifiedAt: string | null;
  balanceSol: number | null;
};

/**
 * Solana link + fund setup (expects ancestor `SolanaWalletProviders`, e.g. `app/account/layout.tsx`).
 */
export default function WalletSettingsSection() {
  const { publicKey, signMessage, connected } = useWallet();
  const [account, setAccount] = useState<AccountWalletState | null>(null);
  const [loading, setLoading] = useState(true);
  const [linkBusy, setLinkBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/account/wallet");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setAccount({
        linkedSolanaPublicKey: data.linkedSolanaPublicKey ?? null,
        linkedWalletVerifiedAt: data.linkedWalletVerifiedAt ?? null,
        balanceSol: typeof data.balanceSol === "number" ? data.balanceSol : null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function unlink() {
    setError(null);
    setSuccess(null);
    const res = await fetch("/api/account/wallet", { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Failed to unlink");
      return;
    }
    setSuccess("Wallet unlinked.");
    await refresh();
  }

  async function linkConnectedWallet() {
    setLinkBusy(true);
    setError(null);
    setSuccess(null);
    try {
      if (!publicKey || !signMessage) {
        throw new Error("Connect a Solana wallet that supports message signing (e.g. Phantom).");
      }
      const msgRes = await fetch("/api/account/wallet/link-message");
      const msgData = await msgRes.json();
      if (!msgRes.ok) throw new Error(msgData.error || "Could not get link message");
      const message = msgData.message as string;
      const encoded = new TextEncoder().encode(message);
      const signature = await signMessage(encoded);
      const linkRes = await fetch("/api/account/wallet/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          publicKey: publicKey.toBase58(),
          message,
          signatureBase64: uint8ArrayToBase64(signature),
        }),
      });
      const linkData = await linkRes.json();
      if (!linkRes.ok) {
        throw new Error(
          typeof linkData.error === "string" ? linkData.error : "Link failed"
        );
      }
      setSuccess("Wallet linked. You can fund agent wallets from each agent’s wallet page.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Link failed");
    } finally {
      setLinkBusy(false);
    }
  }

  const linked = account?.linkedSolanaPublicKey ?? null;
  const matchesConnected =
    linked && publicKey && publicKey.toBase58() === linked;

  return (
    <section id="wallet" className="card space-y-4 scroll-mt-24">
      <div>
        <h2 className="font-semibold text-lg text-white">Solana wallet</h2>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Clawbank uses <strong className="text-[var(--text-secondary)]">Solana</strong> (devnet by default). Link the
          address you use in Phantom or Solflare to your account with a signed message. Agent wallets stay custodial;
          you fund them by signing SOL transfers from this address.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 text-sm p-3">{error}</div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-sm p-3">
          {success}
        </div>
      )}

      <div className="space-y-4 pt-1">
        <h3 className="text-sm font-medium text-[var(--text-secondary)]">Connect browser wallet</h3>
        <p className="text-sm text-[var(--text-muted)]">
          Use Phantom or Solflare on the same cluster as the app (
          <span className="font-mono text-xs break-all">{getPublicSolanaRpcUrl()}</span>
          ).
        </p>
        <WalletMultiButton className="!bg-claw-accent !text-black hover:!opacity-90" />

        {loading ? (
          <p className="text-[var(--text-muted)] text-sm">Loading wallet status…</p>
        ) : (
          <>
            <div className="text-sm text-[var(--text)]">
              <span className="text-[var(--text-muted)]">Linked address: </span>
              {linked ? (
                <span className="font-mono break-all">{linked}</span>
              ) : (
                <span className="text-[var(--text-muted)]">None</span>
              )}
            </div>
            {linked && account?.balanceSol != null && (
              <p className="text-sm text-claw-accent">Balance (RPC): {account.balanceSol} SOL</p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {connected && signMessage && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={linkBusy}
                  onClick={() => void linkConnectedWallet()}
                >
                  {linkBusy ? "Signing…" : "Sign message & link this wallet"}
                </button>
              )}
              {linked && (
                <button type="button" className="btn btn-secondary" onClick={() => void unlink()}>
                  Unlink
                </button>
              )}
            </div>

            {linked && !matchesConnected && connected && (
              <p className="text-amber-500 text-sm">
                Connected wallet does not match your linked address. Connect the linked wallet to fund agents, or link
                the currently connected wallet.
              </p>
            )}
          </>
        )}
      </div>

      <p className="text-[var(--text-muted)] text-xs pt-2 border-t border-[var(--border)]">
        Ethereum wallets (MetaMask, Rabby) are not used for SOL here unless you add a separate chain later.
      </p>
    </section>
  );
}
