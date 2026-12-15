import { useEffect, useRef, type ReactNode } from "react";

export function DecisionFrame({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), [title]);
  return (
    <section aria-label="Decision needed" className="reveal sticky top-0 z-10 rounded-card border border-line border-l-[3px] border-l-accent bg-page p-5 shadow-float">
      <p className="micro">Decision needed</p>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <h2 ref={heading} tabIndex={-1} className="text-xl leading-[26px] text-text focus-visible:outline-none">{title}</h2>
        {badge}
      </div>
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}
