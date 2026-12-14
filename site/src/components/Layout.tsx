import type { ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-[1440px] px-4 md:px-8 lg:px-12 xl:px-16 ${className}`}>{children}</div>;
}

export function Section({ id, labelledBy, children, className = "" }: { id?: string; labelledBy: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={labelledBy} className={`mt-20 md:mt-24 lg:mt-32 ${className}`}>
      {children}
    </section>
  );
}

const SIZES = { l: "headline-l", m: "headline-m", s: "headline-s", xs: "headline-xs" };

export function Title({ id, claim, rest, size = "l", className = "", dark = false, stack = false }: { id?: string; claim: string; rest?: string; size?: keyof typeof SIZES; className?: string; dark?: boolean; stack?: boolean }) {
  return (
    <h2 id={id} className={`${SIZES[size]} ${dark ? "text-white" : "text-ink"} ${className}`}>
      {claim}
      {rest && <span className={`${dark ? "text-white/60" : "text-hushed"} ${stack ? "block" : ""}`}> {rest}</span>}
    </h2>
  );
}

export function Kicker({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return <p className={`mb-6 lg:mb-8 ${dark ? "text-white/60" : "text-hushed"}`}>{children}</p>;
}
