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

/** Marketplace listings are served by the Nest API (`/api/marketplace` on the API host), not Next. */
export function isMarketplacePublicRead(_pathname: string, _method: string): boolean {
  return false;
}

export function isAuthPublicPath(pathname: string): boolean {
  if (AUTH_PUBLIC_EXACT.has(pathname)) return true;
  if (pathname.startsWith("/auth/callback")) return true;
  // Cron is public at the edge; route handler must validate CRON_SECRET in production.
  if (pathname.startsWith("/api/cron")) return true;
  return false;
}
