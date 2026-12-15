import { CASE_FILES } from "../parsers/assembleCase.ts";

export type DocKind = "itr" | "form26as" | "form16" | "intimation" | "ais" | "nudge" | "answers" | "spec";

export const DOC_KINDS: DocKind[] = ["itr", "form26as", "form16", "intimation", "ais", "nudge", "answers", "spec"];

export const DOC_LABEL: Record<DocKind, string> = {
  itr: "Return, filed or draft (ITR JSON)",
  form26as: "Form 26AS",
  form16: "Form 16",
  intimation: "Notice u/s 143(1)",
  ais: "AIS",
  nudge: "Message from the department",
  answers: "Answers to questions",
  spec: "Case spec",
};

export interface IncomingFile {
  name: string;
  text: string;
  kind?: DocKind;
}

export interface PlacedFile {
  originalName: string;
  name: string;
  kind: DocKind;
  text: string;
}

const json = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const kindFromName = (name: string): DocKind | null => {
  const n = name.toLowerCase();
  if (n === CASE_FILES.itr) return "itr";
  if (n === CASE_FILES.form26as) return "form26as";
  if (n === CASE_FILES.ais) return "ais";
  if (n === CASE_FILES.intimation) return "intimation";
  if (n === CASE_FILES.nudge) return "nudge";
  if (n === CASE_FILES.answers) return "answers";
  if (n === "spec.json") return "spec";
  if (CASE_FILES.form16Pattern.test(n)) return "form16";
  return null;
};

export function sniff(name: string, text: string): DocKind | null {
  const body = text.replace(/^﻿/, "");
  const parsed = /^\s*[[{]/.test(body) ? json(body) : undefined;
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
    const o = parsed as Record<string, unknown>;
    if (o.ITR && typeof o.ITR === "object") return "itr";
    if (typeof o.caseId === "string" && typeof o.pan === "string" && Array.isArray(o.employers)) return "spec";
    if (Object.values(o).every((v) => typeof v === "string") && Object.keys(o).length > 0) return "answers";
  }
  if (/^\s*info_code\s*,/im.test(body)) return "ais";
  if (/form\s*26as/i.test(body) || /^\^?\d+\^[^\n]*\^/m.test(body)) return "form26as";
  if (/143\s*\(1\)/.test(body) && /\|/.test(body) && /demand id|date of intimation|as computed/i.test(body)) return "intimation";
  if (/^\s*Employer\s*:/im.test(body) && /^\s*TAN\s*:/im.test(body)) return "form16";
  if (/form\s*16\b/i.test(body) && /^\s*Q[1-4]\s*\|/im.test(body)) return "form16";
  const fromName = kindFromName(name);
  if (fromName) return fromName;
  if (body.length <= 4000 && !body.includes("|") && /\b(AIS|return|income|tax|deduction)\b/i.test(body)) return "nudge";
  return null;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32);

function form16Slug(file: IncomingFile): string {
  const employer = /^\s*Employer\s*:\s*(.+)$/im.exec(file.text)?.[1];
  const fromEmployer = employer ? slug(employer.split(/\s+/)[0] ?? "") : "";
  const fromName = slug(file.name.replace(/\.[a-z0-9]+$/i, "").replace(/^form-?16[-_ ]?/i, ""));
  return fromEmployer || fromName || "employer";
}

const CANONICAL: Record<Exclude<DocKind, "form16">, string> = {
  itr: CASE_FILES.itr,
  form26as: CASE_FILES.form26as,
  intimation: CASE_FILES.intimation,
  ais: CASE_FILES.ais,
  nudge: CASE_FILES.nudge,
  answers: CASE_FILES.answers,
  spec: "spec.json",
};

export function placeFiles(files: IncomingFile[]): { placed: PlacedFile[]; unknown: string[]; duplicates: string[] } {
  const placed: PlacedFile[] = [];
  const unknown: string[] = [];
  const duplicates: string[] = [];
  const used = new Set<string>();
  for (const file of files) {
    const kind = file.kind ?? sniff(file.name, file.text);
    if (!kind) {
      unknown.push(file.name);
      continue;
    }
    let name: string;
    if (kind === "form16") {
      const base = `form16-${form16Slug(file)}`;
      name = `${base}.txt`;
      for (let i = 2; used.has(name); i++) name = `${base}-${i}.txt`;
    } else {
      name = CANONICAL[kind];
      if (used.has(name)) {
        duplicates.push(file.name);
        continue;
      }
    }
    used.add(name);
    placed.push({ originalName: file.name, name, kind, text: file.text.replace(/^﻿/, "") });
  }
  return { placed, unknown, duplicates };
}
