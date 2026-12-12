import type { ReactNode } from "react";

export function RefChip({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className="figure inline-flex items-center gap-1 rounded-sm border border-ink-100 bg-primary-soft px-1.5 py-0.5 text-[11px] font-medium text-ink-700"
    >
      <svg aria-hidden width="10" height="10" viewBox="0 0 10 10" className="text-ink-500">
        <path d="M2 1h4l2 2v6H2z" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
      {children}
    </span>
  );
}

const STAMP = {
  approved: "border-success text-success-strong",
  awaiting: "border-accent-strong text-accent-strong",
  denied: "border-danger text-danger-strong",
  blocked: "border-primary text-primary",
} as const;

export function Stamp({ kind, children }: { kind: keyof typeof STAMP; children: ReactNode }) {
  return (
    <span className={`inline-block -rotate-3 rounded-sm border-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${STAMP[kind]}`}>
      {children}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="figure text-xs font-medium uppercase tracking-[0.18em] text-accent-strong">{children}</p>;
}

export function Section({ id, eyebrow, title, intro, children, sunk }: { id: string; eyebrow: string; title: string; intro?: ReactNode; children: ReactNode; sunk?: boolean }) {
  return (
    <section id={id} className={`border-t border-rule ${sunk ? "bg-sunk" : ""}`}>
      <div className="mx-auto max-w-6xl px-6 py-20 md:py-24">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-3 max-w-3xl font-serif text-3xl font-semibold leading-tight text-primary md:text-[2.4rem]">{title}</h2>
        {intro && <p className="mt-4 max-w-2xl text-lg text-body">{intro}</p>}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

export function Sheet({ children, className = "", reference }: { children: ReactNode; className?: string; reference?: string }) {
  return (
    <div className={`rounded-md border border-rule bg-surface shadow-[var(--shadow-sheet)] ${className}`}>
      {reference && <div className="figure border-b border-rule px-5 py-2 text-[11px] uppercase tracking-[0.14em] text-muted">{reference}</div>}
      {children}
    </div>
  );
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
