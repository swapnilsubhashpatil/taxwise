import { Link } from "../router";

export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className={`flex min-h-11 items-center gap-2 ${dark ? "text-white" : "text-ink"}`} aria-label="Taxwise home">
      <svg aria-hidden width="20" height="20" viewBox="0 0 22 22">
        <rect width="22" height="22" rx="5" fill="currentColor" />
        <path d="M6 7h10M11 7v9" stroke={dark ? "var(--dark)" : "#ffffff"} strokeWidth="2.2" strokeLinecap="round" />
        <rect x="15" y="15" width="4" height="4" rx="1" fill="var(--accent)" />
      </svg>
      <span className="text-[19px] leading-none tracking-[-0.02em]">taxwise</span>
    </Link>
  );
}
