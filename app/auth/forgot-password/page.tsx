"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { getClientAuthOrigin } from "@/lib/auth/client-auth-origin";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase/client";
import { AuthBrandMark } from "@/components/auth/AuthBrandMark";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    try {
      const supabase = createSupabaseBrowserClient();
      const origin = getClientAuthOrigin();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email,
        {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/auth/reset-password")}`,
        }
      );
      if (resetError) throw resetError;
      setMessage(
        "If an account exists for this email, you will receive a reset link shortly."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <AuthBrandMark />
      <h1 className="auth-title">Reset password</h1>
      <p className="auth-subtitle">
        Enter your work email and we&apos;ll send you a link to choose a new password.
      </p>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="auth-label" htmlFor="forgot-email">
            Email
          </label>
          <input
            id="forgot-email"
            className="auth-input"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@example.com"
          />
        </div>
        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        {message && <div className="auth-alert auth-alert--success">{message}</div>}
        <button className="auth-btn-primary" type="submit" disabled={loading}>
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>
      <div className="auth-footer">
        <Link href="/auth/login" className="auth-link">
          ← Back to sign in
        </Link>
      </div>
    </div>
  );
}
