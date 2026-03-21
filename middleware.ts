import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import {
  isAuthPublicPath,
  isMarketplacePublicRead,
} from "@/lib/auth/public-paths";
import { publicSiteUrl } from "@/lib/auth/public-origin";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import {
  getMaxSessionSeconds,
  SESSION_STARTED_COOKIE,
} from "@/lib/auth/session-cookie";

/**
 * Strict auth: every route requires a valid Supabase session except allowlisted auth + cron.
 * Supabase stores access + refresh tokens in httpOnly cookies and refreshes automatically.
 * AUTH_MAX_SESSION_SECONDS enforces absolute wall-clock re-login (see session-cookie.ts).
 */
export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // TEMP: matches Nest SupabaseAuthGuard — no login redirect when using local Postgres only.
  if (process.env.DATABASE_ENV?.trim().toLowerCase() === "local") {
    return NextResponse.next({ request });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    const errUrl = publicSiteUrl(request, "/auth/error");
    errUrl.searchParams.set("reason", "missing_auth_config");
    return NextResponse.redirect(errUrl);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const publicPath =
    isAuthPublicPath(pathname) ||
    isMarketplacePublicRead(pathname, request.method);

  if (user) {
    const maxSec = getMaxSessionSeconds();
    const startedRaw = request.cookies.get(SESSION_STARTED_COOKIE)?.value;
    const started = startedRaw ? parseInt(startedRaw, 10) : NaN;
    const now = Math.floor(Date.now() / 1000);

    if (Number.isFinite(started)) {
      if (now - started > maxSec) {
        const out = publicSiteUrl(request, "/auth/sign-out");
        out.searchParams.set("reason", "session_expired");
        return NextResponse.redirect(out);
      }
    } else {
      response.cookies.set(SESSION_STARTED_COOKIE, String(now), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: maxSec,
      });
    }
  }

  if (!user && !publicPath) {
    const loginUrl = publicSiteUrl(request, "/auth/login");
    loginUrl.searchParams.set("next", safeNextPath(pathname));
    return NextResponse.redirect(loginUrl);
  }

  if (user && pathname === "/auth/login") {
    const next = safeNextPath(request.nextUrl.searchParams.get("next"));
    return NextResponse.redirect(publicSiteUrl(request, next));
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
