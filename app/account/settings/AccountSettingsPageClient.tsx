"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import WalletSettingsSection from "@/components/account/WalletSettingsSection";

type ProfileUser = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export default function AccountSettingsPageClient() {
  const searchParams = useSearchParams();
  const [profile, setProfile] = useState<ProfileUser | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/users");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load profile");
        }
        const row = Array.isArray(data) ? data[0] : null;
        if (!cancelled) {
          setProfile(
            row && typeof row === "object" && "id" in row ? (row as ProfileUser) : null
          );
        }
      } catch (e) {
        if (!cancelled) {
          setProfileError(e instanceof Error ? e.message : "Failed to load profile");
        }
      } finally {
        if (!cancelled) setProfileLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (searchParams.get("section") !== "wallet") return;
    const id = requestAnimationFrame(() => {
      document.getElementById("wallet")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(id);
  }, [searchParams]);

  const created = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  return (
    <div className="max-w-3xl">
      <Link href="/agents" className="text-[var(--text-muted)] hover:text-white mb-6 inline-block text-sm">
        ← Agents
      </Link>
      <h1 className="text-3xl font-bold mb-1 text-white">Profile settings</h1>
      <p className="text-[var(--text-muted)] mb-10 text-sm">
        Your account details and Solana wallet used to fund agent wallets.
      </p>

      <div className="space-y-8">
        <section id="profile" className="card space-y-4 scroll-mt-24">
          <h2 className="font-semibold text-lg text-white">Profile</h2>
          {profileLoading && <p className="text-sm text-[var(--text-muted)]">Loading…</p>}
          {profileError && (
            <p className="text-sm text-red-400">{profileError}</p>
          )}
          {!profileLoading && !profileError && profile && (
            <dl className="grid gap-3 text-sm">
              <div>
                <dt className="text-[var(--text-muted)] text-xs uppercase tracking-wide">Name</dt>
                <dd className="text-[var(--text)] mt-0.5">{profile.name}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)] text-xs uppercase tracking-wide">Email</dt>
                <dd className="text-[var(--text)] mt-0.5 break-all">{profile.email}</dd>
              </div>
              {created && (
                <div>
                  <dt className="text-[var(--text-muted)] text-xs uppercase tracking-wide">Member since</dt>
                  <dd className="text-[var(--text)] mt-0.5">{created}</dd>
                </div>
              )}
            </dl>
          )}
          {!profileLoading && !profileError && !profile && (
            <p className="text-sm text-[var(--text-muted)]">Could not load profile.</p>
          )}
          <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
            Email and sign-in are managed by Supabase. To change your password, use the link below if you use email
            login.
          </p>
        </section>

        <section id="security" className="card space-y-3 scroll-mt-24">
          <h2 className="font-semibold text-lg text-white">Security</h2>
          <p className="text-sm text-[var(--text-muted)]">
            For email/password accounts, you can request a reset link to set a new password.
          </p>
          <Link href="/auth/forgot-password" className="btn btn-secondary text-sm inline-flex w-fit">
            Forgot password
          </Link>
        </section>

        <WalletSettingsSection />
      </div>
    </div>
  );
}
