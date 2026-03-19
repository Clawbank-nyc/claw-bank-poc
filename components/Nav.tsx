"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const activeClasses =
  "text-white font-semibold rounded-full px-3 py-1.5 bg-[var(--pill-bg)]";
const inactiveClasses = "text-[var(--text-muted)] hover:text-white transition-colors";

export default function Nav() {
  const pathname = usePathname() ?? "";
  const isMarketplace = pathname === "/";
  const isAgents = pathname.startsWith("/agents");
  const isWorkflow = pathname.startsWith("/workflow");

  return (
    <nav className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
