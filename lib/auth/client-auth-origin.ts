/**
 * Origin for Supabase `redirectTo` / email links from **client** auth flows.
 *
 * Prefer **`window.location.origin`** when in the browser so redirects stay aligned with the
 * address bar (any host/port — localhost vs 127.0.0.1 vs prod domain). Avoids baking
 * `NEXT_PUBLIC_APP_URL` (e.g. `http://localhost:3000`) when the user opened the app on another origin.
 *
 * Falls back to `NEXT_PUBLIC_APP_URL` only when `window` is unavailable (should be rare for callers).
 */
export function getClientAuthOrigin(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (fromEnv && /^https?:\/\//i.test(fromEnv)) return fromEnv;
  return "";
}
