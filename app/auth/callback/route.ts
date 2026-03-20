import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { safeNextPath } from "@/lib/auth/safe-redirect";
import {
  getMaxSessionSeconds,
  SESSION_STARTED_COOKIE,
} from "@/lib/auth/session-cookie";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const nextRaw = requestUrl.searchParams.get("next");
  const next = safeNextPath(nextRaw);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(new URL("/auth/error?reason=missing_auth", request.url));
  }

  if (code) {
    const response = NextResponse.redirect(new URL(next, request.url));
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const login = new URL("/auth/login", request.url);
      login.searchParams.set("error", encodeURIComponent(error.message));
      return NextResponse.redirect(login);
    }

    const now = Math.floor(Date.now() / 1000);
    const maxSec = getMaxSessionSeconds();
    response.cookies.set(SESSION_STARTED_COOKIE, String(now), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxSec,
    });
    return response;
  }

  return NextResponse.redirect(new URL("/auth/login", request.url));
}
