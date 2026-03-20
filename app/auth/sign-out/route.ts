import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { publicSiteUrl } from "@/lib/auth/public-origin";
import { SESSION_STARTED_COOKIE } from "@/lib/auth/session-cookie";

export async function GET(request: NextRequest) {
  const login = publicSiteUrl(request, "/auth/login");
  const reason = request.nextUrl.searchParams.get("reason");
  if (reason) login.searchParams.set("reason", reason);

  const response = NextResponse.redirect(login);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    response.cookies.delete(SESSION_STARTED_COOKIE);
    return response;
  }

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

  await supabase.auth.signOut();
  response.cookies.set(SESSION_STARTED_COOKIE, "", {
    maxAge: 0,
    path: "/",
  });
  return response;
}
