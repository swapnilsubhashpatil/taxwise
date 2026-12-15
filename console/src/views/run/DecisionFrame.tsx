import { useEffect, useRef, type ReactNode } from "react";
import { Badge } from "../../components/Badge.tsx";

export function DecisionFrame({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  const frame = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.current?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <section ref={frame} aria-label="Decision needed" className="reveal scroll-mt-24 rounded-card border border-line bg-page">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <p className="text-sm text-hushed">Decision needed</p>
        {badge ?? <Badge tone="accent">Waiting for you</Badge>}
      </div>
      <div className="space-y-4 p-5">
        <h2 ref={heading} tabIndex={-1} className="text-xl leading-[26px] text-text focus-visible:outline-none">{title}</h2>
        {children}
      </div>
    </section>
  );
}
