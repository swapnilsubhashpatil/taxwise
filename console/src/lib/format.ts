import type { Verdict } from "./api.ts";

const inrFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export const inr = (rupees: number) => `${rupees < 0 ? "−" : ""}₹${inrFormat.format(Math.abs(rupees))}`;

export const count = (n: number) => inrFormat.format(n);

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const formatDate = (iso: string) => dateFormat.format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));

const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" });

export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

export const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

export const daysUntil = (iso: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(todayIso())) / 86_400_000);

export function countdown(iso: string): { label: string; urgent: boolean; overdue: boolean } {
  const days = daysUntil(iso);
  if (days < 0) return { label: `${-days} ${-days === 1 ? "day" : "days"} overdue`, urgent: true, overdue: true };
  if (days === 0) return { label: "Due today", urgent: true, overdue: false };
  return { label: `${days} ${days === 1 ? "day" : "days"} left`, urgent: days <= 14, overdue: false };
}

export const toolBase = (name: string) => name.split("__").pop()?.split(".").pop() ?? name;

export type Tone = "neutral" | "info" | "accent" | "good" | "bad";

export const VERDICT: Record<Verdict, { label: string; tone: Tone }> = {
  DISPUTE_DEMAND: { label: "Don’t pay", tone: "good" },
  PAY_DEMAND: { label: "Pay the demand", tone: "neutral" },
  CORRECT_RETURN: { label: "Fix the return", tone: "accent" },
  AIS_FEEDBACK: { label: "Correct AIS", tone: "info" },
  FIX_BEFORE_FILING: { label: "Fix before filing", tone: "accent" },
  READY_TO_FILE: { label: "Ready to file", tone: "good" },
  ASK_USER: { label: "Needs your answer", tone: "accent" },
  NO_ACTION: { label: "Nothing to do", tone: "good" },
  STOP: { label: "Stopped", tone: "bad" },
};

export const usd = (n: number | null | undefined) => (n === null || n === undefined ? "Not priced" : n < 0.01 ? "under $0.01" : `$${n.toFixed(2)}`);

export const tokens = (m: { inputTokens: number; outputTokens: number; cacheReadTokens: number } | null) => (m ? m.inputTokens + m.outputTokens : 0);

export const duration = (start: number, end: number | null) => {
  const s = Math.max(0, Math.round(((end ?? Date.now()) - start) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
};

const dayTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const when = (ms: number) => {
  const mins = Math.round((Date.now() - ms) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  if (new Date(ms).toDateString() === new Date().toDateString()) return `Today, ${formatTime(new Date(ms).toISOString())}`;
  return dayTime.format(new Date(ms));
};

export const isToday = (ms: number) => new Date(ms).toDateString() === new Date().toDateString();

export const AGENT_LABEL: Record<string, string> = {
  "taxwise-desk": "Desk",
  "taxwise-batch": "CA triage",
  "taxwise-watcher": "Deadline watcher",
};

export const RUN_STATUS: Record<string, { label: string; tone: Tone }> = {
  starting: { label: "Starting", tone: "info" },
  running: { label: "Running", tone: "info" },
  paused: { label: "Needs you", tone: "accent" },
  done: { label: "Finished", tone: "good" },
  error: { label: "Stopped", tone: "bad" },
};

export const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export const prose = (s: string) => s.replace(/(\w)'(\w)/g, "$1’$2");
