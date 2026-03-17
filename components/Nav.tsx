"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const activeClasses =
  "text-term-cyan font-semibold rounded px-2 py-1 shadow-[0_0_12px_var(--term-cyan)] bg-term-cyan/10 border border-term-cyan/50";
const inactiveClasses = "text-term-muted hover:text-term-cyan hover:underline";

export default function Nav() {
  const pathname = usePathname() ?? "";
  const isMarketplace = pathname === "/";
  const isAgents = pathname.startsWith("/agents");
  const isWorkflow = pathname.startsWith("/workflow");

  return (
    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="text-term-green">~</span>
      <span className="text-term-muted">$</span>
      <Link
        href="/"
        className={isMarketplace ? activeClasses : inactiveClasses}
      >
        marketplace
      </Link>
      <Link
        href="/agents"
        className={isAgents ? activeClasses : inactiveClasses}
      >
        agents
      </Link>
      <Link
        href="/workflow"
        className={isWorkflow ? activeClasses : inactiveClasses}
      >
        workflow
      </Link>
    </nav>
  );
}
