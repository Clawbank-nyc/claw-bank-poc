import type { NextRequest } from "next/server";

/**
 * Public origin for redirects and absolute URLs — derived from the request only (no
 * `NEXT_PUBLIC_APP_URL`). Uses proxy headers set by Cloud Run, load balancers, and reverse proxies.
 *
 * In Docker, `request.url` is often `http://0.0.0.0:8080/...`; we avoid that via `Host` /
 * `X-Forwarded-*` or localhost fallback.
 */
export function getPublicSiteOrigin(request: NextRequest): string {
  const xfHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const xfProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const hostHeader = request.headers.get("host")?.split(",")[0]?.trim();

  if (xfHost) {
    const proto = xfProto || "https";
    return `${proto}://${xfHost}`;
  }

  if (hostHeader && !hostHeader.startsWith("0.0.0.0")) {
    const isLocal =
      hostHeader.startsWith("localhost:") ||
      hostHeader.startsWith("127.0.0.1:") ||
      hostHeader === "localhost" ||
      hostHeader.startsWith("[::1]");
    const proto = xfProto || (isLocal ? "http" : "https");
    return `${proto}://${hostHeader}`;
  }

  try {
    const u = new URL(request.url);
    if (u.hostname === "0.0.0.0" || u.hostname === "[::]" || u.hostname === "::") {
      const port = u.port || "8080";
      return `http://localhost:${port}`;
    }
    return u.origin;
  } catch {
    return "http://localhost:3000";
  }
}

/** Build an absolute URL for a same-site path (must start with `/`). */
export function publicSiteUrl(request: NextRequest, pathname: string): URL {
  const base = getPublicSiteOrigin(request);
  return new URL(pathname, `${base}/`);
}
