import Link from "next/link";

/** ClawBank brand mark: lightning bolt + text. */
export default function Logo() {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 shrink-0 no-underline text-white hover:text-white"
    >
      <span
        className="flex items-center justify-center w-9 h-9 rounded-lg bg-gradient-to-br from-[var(--gradient-from)] to-[var(--gradient-to)] text-white"
        aria-hidden
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="shrink-0"
        >
          <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
        </svg>
      </span>
      <span className="font-semibold text-lg tracking-tight">ClawBank</span>
    </Link>
  );
}
