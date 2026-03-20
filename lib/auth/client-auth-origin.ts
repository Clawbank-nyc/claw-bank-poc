/**
 * Canonical browser-facing origin for Supabase `redirectTo` / email links.
 * Prefer `NEXT_PUBLIC_APP_URL` so Docker/SSR never leaks `0.0.0.0:8080`.
 */
export function getClientAuthOrigin(): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (fromEnv && /^https?:\/\//i.test(fromEnv)) return fromEnv;
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}
