/**
 * Routes that never require a Supabase session.
 * Everything else is protected when Supabase env is configured (strict mode).
 */
export const AUTH_PUBLIC_EXACT = new Set([
  "/auth/login",
  "/auth/forgot-password",
  "/auth/reset-password",
  "/auth/error",
  "/auth/sign-out",
]);

/**
 * Marketplace listing API: readable without signing in (GET/HEAD/OPTIONS only).
 * The app home `/` requires auth — guests are sent to `/auth/login` (landing = login flow).
 */
export function isMarketplacePublicRead(pathname: string, method: string): boolean {
  const m = method.toUpperCase();
  if (m !== "GET" && m !== "HEAD" && m !== "OPTIONS") return false;
  if (pathname === "/api/marketplace") return true;
  return false;
}

export function isAuthPublicPath(pathname: string): boolean {
  if (AUTH_PUBLIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/auth/callback")) return true;
  // Cron is public at the edge; route handler must validate CRON_SECRET in production.
  if (pathname.startsWith("/api/cron")) return true;
  return false;
}
