import type { ReactNode } from "react";

export function Frame({ title, label, className = "", children }: { title: string; label?: string; className?: string; children: ReactNode }) {
  return (
    <figure aria-label={label} className={`overflow-hidden rounded-xl border border-line bg-white ${className}`}>
      <div className="relative flex h-9 items-center border-b border-line px-3">
        <span className="truncate text-xs text-hushed">{title}</span>
      </div>
      {children}
    </figure>
  );
}
