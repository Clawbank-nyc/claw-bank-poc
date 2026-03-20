"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { getClientAuthOrigin } from "@/lib/auth/client-auth-origin";
import { createSupabaseBrowserClient } from "@/lib/auth/supabase/client";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import { AuthBrandMark } from "@/components/auth/AuthBrandMark";
import { GitHubLogo, GoogleLogo } from "@/components/auth/social-icons";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeNextPath(searchParams.get("next"));
  const reason = searchParams.get("reason");
  const oauthError = searchParams.get("error");

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reasonMessage =
    reason === "session_expired"
      ? "Your session expired. Please sign in again."
      : "";

  async function signInWithOAuth(provider: "google" | "github") {
    setOauthLoading(provider);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const origin = getClientAuthOrigin();
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth failed");
      setOauthLoading(null);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const supabase = createSupabaseBrowserClient();
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        router.push(nextPath);
        router.refresh();
        return;
      }

      const origin = getClientAuthOrigin();
      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(
            nextPath
          )}`,
          data: {
            full_name: name.trim() || undefined,
          },
        },
      });
      if (signUpError) throw signUpError;
      setMessage("Check your email to confirm your account.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <AuthBrandMark />

      <h1 className="auth-title">
        {mode === "signin" ? "Welcome back" : "Create an account"}
      </h1>
      <p className="auth-subtitle">
        {mode === "signin"
          ? "Sign in to manage your AI agents"
          : "Start building financial infra for your AI"}
      </p>

      {(reasonMessage || oauthError) && (
        <div className="auth-alert auth-alert--error">
          {reasonMessage}
          {oauthError && (
            <span className="block mt-1">
              {decodeURIComponent(oauthError)}
            </span>
          )}
        </div>
      )}

      <button
        type="button"
        className="auth-social-btn"
        disabled={!!oauthLoading}
        onClick={() => signInWithOAuth("google")}
      >
        <GoogleLogo />
        {oauthLoading === "google"
          ? "Connecting…"
          : mode === "signin"
            ? "Continue with Google"
            : "Sign up with Google"}
      </button>
      <button
        type="button"
        className="auth-social-btn"
        disabled={!!oauthLoading}
        onClick={() => signInWithOAuth("github")}
      >
        <GitHubLogo className="auth-github-icon" />
        {oauthLoading === "github"
          ? "Connecting…"
          : mode === "signin"
            ? "Continue with GitHub"
            : "Sign up with GitHub"}
      </button>

      <div className="auth-divider">
        <span>or</span>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        {mode === "signup" && (
          <div>
            <label className="auth-label" htmlFor="auth-name">
              Name <span className="text-[#6b7280] font-normal">(Optional)</span>
            </label>
            <input
              id="auth-name"
              className="auth-input"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Satoshi Nakamoto"
            />
          </div>
        )}

        <div>
          <label className="auth-label" htmlFor="auth-email">
            {mode === "signup" ? "Work Email" : "Email"}
          </label>
          <input
            id="auth-email"
            className="auth-input"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="developer@example.com"
          />
        </div>

        <div>
          {mode === "signin" ? (
            <div className="auth-label-row">
              <label className="auth-label m-0" htmlFor="auth-password">
                Password
              </label>
              <Link href="/auth/forgot-password" className="auth-link">
                Forgot?
              </Link>
            </div>
          ) : (
            <label className="auth-label" htmlFor="auth-password">
              Password
            </label>
          )}
          <input
            id="auth-password"
            className="auth-input"
            type="password"
            required
            minLength={8}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
          {mode === "signup" && (
            <p className="auth-hint">Minimum 8 characters</p>
          )}
        </div>

        {error && <div className="auth-alert auth-alert--error">{error}</div>}
        {message && <div className="auth-alert auth-alert--success">{message}</div>}

        <button className="auth-btn-primary" type="submit" disabled={loading}>
          {loading
            ? "Please wait…"
            : mode === "signin"
              ? "Sign In"
              : "Create Account"}
        </button>
      </form>

      <div className="auth-footer">
        {mode === "signin" ? (
          <>
            Don&apos;t have an account?{" "}
            <button type="button" className="auth-link" onClick={() => setMode("signup")}>
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button type="button" className="auth-link" onClick={() => setMode("signin")}>
              Sign in
            </button>
          </>
        )}
      </div>

      <p className="auth-note">
        Enable Google &amp; GitHub under Supabase → Authentication → Providers.
      </p>
    </div>
  );
}
