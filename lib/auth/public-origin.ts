import type { NextRequest } from "next/server";

/**
 * Origin users should see in the browser (redirect Location, OAuth return base).
 *
 * In Docker/Cloud Run, `request.url` is often `http://0.0.0.0:8080/...`, which breaks
 * redirects and Supabase flows. Prefer `NEXT_PUBLIC_APP_URL`, then proxy headers.
 */
export function getPublicSiteOrigin(request: NextRequest): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (fromEnv && /^https?:\/\//i.test(fromEnv)) {
    return fromEnv;
  }

  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const host = forwardedHost.split(",")[0].trim();
    const proto = (forwardedProto?.split(",")[0].trim() || "https").toLowerCase();
    return `${proto}://${host}`;
  }

  return new URL(request.url).origin;
}

/** Build an absolute URL for a same-site path (must start with `/`). */
export function publicSiteUrl(request: NextRequest, pathname: string): URL {
  const base = getPublicSiteOrigin(request);
  return new URL(pathname, `${base}/`);
}
