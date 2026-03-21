import { redirect } from "next/navigation";

/** @deprecated Use `/account/settings` (Solana wallet section). */
export default function AccountWalletRedirectPage() {
  redirect("/account/settings?section=wallet");
}
