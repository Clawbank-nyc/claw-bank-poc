import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";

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
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-mono antialiased text-term-text bg-term-bg min-h-screen">
        <div className="min-h-screen flex flex-col">
          <header className="sticky top-0 z-20 border-b border-term-border bg-term-pane/95 backdrop-blur">
            <div className="w-full px-4 md:px-6 py-3 flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-term-red/80" />
                  <span className="w-3 h-3 rounded-full bg-term-amber/80" />
                  <span className="w-3 h-3 rounded-full bg-term-green/80" />
                </div>
                <span className="text-term-muted text-xs">clawbank</span>
              </div>
              <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <span className="text-term-green">~</span>
                <span className="text-term-muted">$</span>
                <Link href="/" className="text-term-green font-semibold hover:underline">
                  marketplace
                </Link>
                <Link href="/agents" className="text-term-cyan hover:underline">
                  agents
                </Link>
                <Link href="/agents/new" className="text-term-cyan hover:underline">
                  new
                </Link>
              </nav>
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
