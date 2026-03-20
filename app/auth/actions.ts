"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/auth/supabase/server";
import { SESSION_STARTED_COOKIE } from "@/lib/auth/session-cookie";

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  (await cookies()).delete(SESSION_STARTED_COOKIE);
  redirect("/auth/login");
}
