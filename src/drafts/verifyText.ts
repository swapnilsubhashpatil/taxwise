import { parseDate } from "../domain/dates.ts";
import { AY_2026_27 as RULES, SECTION_MAP_2025 } from "../engine/rules/ay2026-27.ts";

export interface UnknownClaim {
  kind: "amount" | "percent" | "date" | "section";
  text: string;
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  unknown: UnknownClaim[];
}

const KNOWN_SECTIONS = new Set([
  ...Object.keys(SECTION_MAP_2025),
  ...Object.values(SECTION_MAP_2025),
  "143(1)(a)", "143", "139", "139(9)", "156", "192", "194", "194A", "199", "200", "203", "288A", "288B", "16", "80C", "80D", "80TTA", "234F", "234-I", "234I", "115BAC", "24Q", "26AS",
]);

function isKnownSection(raw: string): boolean {
  let s = raw.replace(/^(\d+)([a-z]+)/, (_, n: string, l: string) => n + l.toUpperCase());
  while (s) {
    if (KNOWN_SECTIONS.has(s)) return true;
    const cut = s.lastIndexOf("(");
    if (cut <= 0) return false;
    s = s.slice(0, cut);
  }
  return false;
}

const KNOWN_PERCENTS = new Set([0.5, 1, 4, 5, 10, 12, 15, 20, 25, 30, 36, 45, 50, 60, 70, 75, 90, 100]);

const MONEY = /(?:₹|\bRs\.?|\bINR)\s?(-?[\d,]+(?:\.\d{1,2})?)/gi;
const PERCENT = /(\d+(?:\.\d+)?)\s?(?:%|per\s?cent)/gi;
const SECTION = /\b(?:s\.|section|sections|u\/s|sec\.)\s?(\d+[A-Z]{0,2}(?:-[A-Z])?(?:\([0-9a-z]+\))*)/gi;
const DATE_PATTERNS = [/\b\d{4}-\d{2}-\d{2}\b/g, /\b\d{1,2}[-/]\d{1,2}[-/]\d{4}\b/g, /\b\d{1,2}[ -](?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[ -,]*\d{4}\b/gi];

function collectAllowed(source: unknown, amounts: Set<number>, dates: Set<string>, key = ""): void {
  if (typeof source === "number") {
    amounts.add(Math.round(source));
    if (/value|amount|cost|charge|tax|interest|income/i.test(key)) amounts.add(Math.round(source / 100));
    return;
  }
  if (typeof source === "string") {
    if (/^\d{4}-\d{2}-\d{2}$/.test(source)) dates.add(source);
    for (const m of source.matchAll(MONEY)) amounts.add(Math.round(Number(m[1]!.replace(/,/g, ""))));
    return;
  }
  if (Array.isArray(source)) source.forEach((v) => collectAllowed(v, amounts, dates, key));
  else if (source && typeof source === "object") for (const [k, v] of Object.entries(source)) collectAllowed(v, amounts, dates, k);
}

export function verifyText(text: string, ...sources: unknown[]): VerifyResult {
  const amounts = new Set<number>([0]);
  const dates = new Set<string>((Object.values(RULES.deadlines) as unknown[]).filter((d): d is string => typeof d === "string"));
  dates.add(RULES.dueDate139_1);
  for (const s of sources) collectAllowed(s, amounts, dates);

  const unknown: UnknownClaim[] = [];
  let checked = 0;
  for (const m of text.matchAll(MONEY)) {
    checked++;
    const value = Math.round(Number(m[1]!.replace(/,/g, "")));
    if (!amounts.has(value)) unknown.push({ kind: "amount", text: m[0] });
  }
  for (const m of text.matchAll(PERCENT)) {
    checked++;
    if (!KNOWN_PERCENTS.has(Number(m[1]))) unknown.push({ kind: "percent", text: m[0] });
  }
  for (const m of text.matchAll(SECTION)) {
    checked++;
    if (!isKnownSection(m[1]!)) unknown.push({ kind: "section", text: m[0] });
  }
  for (const pattern of DATE_PATTERNS) {
    for (const m of text.matchAll(pattern)) {
      checked++;
      const iso = parseDate(m[0].replace(/,/g, "").replace(/\s+/g, "-").replace(/(\d{1,2})-([A-Za-z]{3})[a-z]*-/, "$1-$2-"));
      if (!iso || !dates.has(iso)) unknown.push({ kind: "date", text: m[0] });
    }
  }
  return { ok: unknown.length === 0, checked, unknown };
}
