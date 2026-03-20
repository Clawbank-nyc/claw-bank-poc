"use client";

import { usePathname } from "next/navigation";
import Nav from "@/components/Nav";
import Logo from "@/components/Logo";
import AuthControls from "@/components/AuthControls";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const isAuthRoute = pathname.startsWith("/auth");

  if (isAuthRoute) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[var(--bg-dark)]/70 backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,0.03)]">
        <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center gap-x-8 gap-y-2">
          <Logo />
          <Nav />
          <div className="ml-auto">
            <AuthControls />
          </div>
        </div>
      </header>

      <main className="flex-1 w-full px-4 md:px-6 py-6 md:py-8">{children}</main>
    </div>
  );
}
