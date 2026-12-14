import type { ReactNode } from "react";
import { Icon } from "../icons";
import { Link } from "../router";

const KINDS = {
  accent: "bg-accent text-ink hover:bg-accent-hover",
  dark: "bg-dark text-white hover:bg-dark/80",
  light: "bg-white text-ink hover:bg-white/80",
  secondary: "bg-frame text-ink hover:bg-line-input",
};

const SIZES = {
  sm: "h-[34px] px-4 text-sm rounded-md",
  md: "h-[42px] px-4 rounded-md",
  lg: "h-[52px] px-5 rounded-lg",
};

export function Anchor({ to, className, children, onClick }: { to: string; className: string; children: ReactNode; onClick?: () => void }) {
  if (to.startsWith("http")) {
    return (
      <a href={to} className={className} target="_blank" rel="noreferrer" onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}

export function Button({ to, kind = "accent", size = "md", className = "", children }: { to: string; kind?: keyof typeof KINDS; size?: keyof typeof SIZES; className?: string; children: ReactNode }) {
  return (
    <Anchor to={to} className={`inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-colors duration-300 ease-standard ${KINDS[kind]} ${SIZES[size]} ${className}`}>
      {children}
    </Anchor>
  );
}

export function TextLink({ to, children, dark = false }: { to: string; children: ReactNode; dark?: boolean }) {
  return (
    <Anchor
      to={to}
      className={`group inline-flex min-h-11 items-center gap-2 transition-colors duration-300 ease-standard ${dark ? "text-white/60 hover:text-white" : "text-hushed hover:text-ink"}`}
    >
      {children}
      <Icon name="arrow" size={14} className="arrow-slide" />
    </Anchor>
  );
}
