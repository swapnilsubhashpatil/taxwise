import type { ReactNode } from "react";
import { cx, type Tone } from "../lib/format.ts";

const TONES: Record<Tone, string> = {
  neutral: "bg-frame-strong text-text",
  info: "bg-info-soft text-ink-700",
  accent: "bg-accent-soft text-accent-ink",
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cx("inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[4px] px-2 text-xs font-medium whitespace-nowrap", TONES[tone])}>{children}</span>;
}
