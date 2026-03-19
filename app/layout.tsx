import type { Metadata } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import Logo from "@/components/Logo";

export const metadata: Metadata = {
  title: "ClawBank — AI Agent Marketplace",
  description: "Create, version, and deploy AI agents. Use agents in-app or from the marketplace. Solana-powered agent wallets.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="bg-term-bg">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,300;0,14..32,400;0,14..32,500;0,14..32,600;0,14..32,700;0,14..32,800;0,14..32,900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased text-white min-h-screen" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
        <div className="min-h-screen flex flex-col">
          <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[var(--bg-dark)]/70 backdrop-blur-xl shadow-[0_1px_0_0_rgba(255,255,255,0.03)]">
            <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center gap-x-8 gap-y-2">
              <Logo />
              <Nav />
            </div>
          </header>

          <main className="flex-1 w-full px-4 md:px-6 py-6 md:py-8">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
