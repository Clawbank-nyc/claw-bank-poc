/** Wall-clock session cap (seconds). JWT access/refresh handled by Supabase; this is absolute re-auth. */
export const SESSION_STARTED_COOKIE = "clawbank_sess_start";
export const DEFAULT_MAX_SESSION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function getMaxSessionSeconds(): number {
  const raw = process.env.AUTH_MAX_SESSION_SECONDS;
  if (!raw) return DEFAULT_MAX_SESSION_SECONDS;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 60 ? n : DEFAULT_MAX_SESSION_SECONDS;
}
