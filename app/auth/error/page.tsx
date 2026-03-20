import Link from "next/link";
import { AuthBrandMark } from "@/components/auth/AuthBrandMark";

export default function AuthErrorPage({
  searchParams,
}: {
  searchParams: { reason?: string };
}) {
  const reason = searchParams.reason;
  const isMissing =
    reason === "missing_auth_config" || reason === "missing_auth";

  return (
    <div className="auth-card">
      <AuthBrandMark />
      <h1 className="auth-title">Authentication unavailable</h1>
      <p className="auth-subtitle">
        {isMissing ? (
          <>
            Strict sign-in is enabled, but{" "}
            <code className="text-xs text-[#d1d5db]">
              NEXT_PUBLIC_SUPABASE_URL
            </code>{" "}
            and{" "}
            <code className="text-xs text-[#d1d5db]">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </code>{" "}
            are missing. Add them to <code className="text-xs">.env</code> and restart.
          </>
        ) : (
          <>Something went wrong. Try signing in again.</>
        )}
      </p>
      <Link href="/auth/login" className="auth-btn-primary text-center no-underline">
        Go to sign in
      </Link>
    </div>
  );
}
