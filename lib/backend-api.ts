import { createSupabaseBrowserClient } from "@/lib/auth/supabase/client";
import { CONTROL_PLANE_API_BASE } from "@/lib/control-plane-api";

function joinBase(path: string): string {
  const base = CONTROL_PLANE_API_BASE.replace(/\/$/, "");
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
}

/** Cookie-backed session can lag one tick behind middleware; wait briefly for INITIAL_SESSION. */
const SESSION_HYDRATION_MS = 1200;

async function getAccessTokenForBackend(): Promise<string | undefined> {
  const supabase = createSupabaseBrowserClient();
  const read = () =>
    supabase.auth.getSession().then(({ data: { session } }) => session?.access_token);

  let token = await read();
  if (token) return token;

  return new Promise((resolve) => {
    let settled = false;
    const done = (t?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subscription.unsubscribe();
      resolve(t);
    };

    const timer = setTimeout(() => done(undefined), SESSION_HYDRATION_MS);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) done(session.access_token);
    });

    void read().then((t) => {
      if (t) done(t);
    });
  });
}

/**
 * Call the Nest API (`NEXT_PUBLIC_CONTROL_PLANE_API`, e.g. `http://localhost:4000/api`).
 * Sends the Supabase access token as `Authorization: Bearer` when `auth` is true (default).
 */
export async function backendFetch(
  path: string,
  init: RequestInit = {},
  options?: { auth?: boolean }
): Promise<Response> {
  const auth = options?.auth !== false;
  const headers = new Headers(init.headers);
  if (auth) {
    const token = await getAccessTokenForBackend();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  if (
    init.body != null &&
    typeof init.body === "string" &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(joinBase(path), { ...init, headers });
}
