/**
 * Origin for Supabase `redirectTo` / email links from **client** auth flows.
 * Uses **`window.location.origin`** only — no env-based URL.
 */
export function getClientAuthOrigin(): string {
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  return "";
}
