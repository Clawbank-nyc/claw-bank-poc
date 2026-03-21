import { Suspense } from "react";
import AccountSettingsPageClient from "./AccountSettingsPageClient";

export default function AccountSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-3xl py-8 text-[var(--text-muted)] text-sm">Loading settings…</div>
      }
    >
      <AccountSettingsPageClient />
    </Suspense>
  );
}
