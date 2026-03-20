"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase/client";
import { AuthBrandMark } from "@/components/auth/AuthBrandMark";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [noSession, setNoSession] = useState(false);

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true);
      else {
        setNoSession(true);
        setReady(true);
      }
    });
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      router.push("/agents");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setLoading(false);
    }
  }

  if (!ready) {
    return (
      <div className="auth-card">
        <AuthBrandMark />
        <p className="auth-subtitle mb-0">Checking your reset session…</p>
      </div>
    );
  }

  if (noSession) {
    return (
      <div className="auth-card">
        <AuthBrandMark />
        <h1 className="auth-title">Link expired or invalid</h1>
        <p className="auth-subtitle">
          Open the reset link from your email, or request a new one.
        </p>
        <Link href="/auth/forgot-password" className="auth-btn-primary text-center no-underline">
          Forgot password
        </Link>
      </div>
    );
  }

  return (
    <div className="auth-card">
      <AuthBrandMark />
      <h1 className="auth-title">Set new password</h1>
      <p className="auth-subtitle">
        Choose a strong password for your account.
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="auth-label" htmlFor="new-pass">
            New password
          </label>
          <input
            id="new-pass"
            className="auth-input"
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          <p className="auth-hint">Minimum 8 characters</p>
        </div>
        <div>
          <label className="auth-label" htmlFor="confirm-pass">
            Confirm password
          </label>
          <input
            id="confirm-pass"
            className="auth-input"
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="••••••••"
          />
        </div>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        <button className="auth-btn-primary" type="submit" disabled={loading}>
          {loading ? "Saving…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
