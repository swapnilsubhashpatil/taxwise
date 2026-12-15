import { createHash } from "node:crypto";
import type { CaseModel, Issue } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { parseAis } from "./ais.ts";
import { parseForm16 } from "./form16.ts";
import { parseForm26as } from "./form26as.ts";
import { parseIntimation } from "./intimation.ts";
import { parseItrJson } from "./itrJson.ts";
import { parseNudge } from "./nudge.ts";
import { issue, type ParseResult } from "./parseResult.ts";

export interface CaseFile {
  name: string;
  text: string;
}

export const CASE_FILES = {
  itr: "itr.json",
  form26as: "26as.txt",
  ais: "ais.csv",
  intimation: "intimation.txt",
  nudge: "nudge.txt",
  answers: "answers.json",
  form16Pattern: /^form16-[a-z0-9-]+\.txt$/i,
} as const;

export function assembleCase(caseId: string, files: CaseFile[], asOf: IsoDate): CaseModel {
  const issues: Issue[] = [];
  const byName = new Map(files.map((f) => [f.name.toLowerCase(), f]));
  const take = <T>(result: ParseResult<T>): T | null => {
    issues.push(...result.issues);
    return result.ok ? result.value : null;
  };

  const itrFile = byName.get(CASE_FILES.itr);
  const filed = itrFile ? take(parseItrJson(itrFile.text, itrFile.name)) : null;
  if (!itrFile) issues.push(issue("FILE_MISSING", "stop", `${CASE_FILES.itr} (the return, filed or draft) is required`, [caseId]));

  const f26 = byName.get(CASE_FILES.form26as);
  const form26as = f26 ? take(parseForm26as(f26.text, f26.name)) : null;
  if (!f26) issues.push(issue("FILE_MISSING", "stop", `${CASE_FILES.form26as} is required`, [caseId]));

  const aisFile = byName.get(CASE_FILES.ais);
  const ais = aisFile ? (take(parseAis(aisFile.text, aisFile.name)) ?? []) : [];

  const form16 = files
    .filter((f) => CASE_FILES.form16Pattern.test(f.name))
    .map((f) => take(parseForm16(f.text, f.name)))
    .filter((f) => f !== null);

  const intFile = byName.get(CASE_FILES.intimation);
  const intimation = intFile ? take(parseIntimation(intFile.text, intFile.name)) : null;

  const nudgeFile = byName.get(CASE_FILES.nudge);
  const nudge = nudgeFile ? parseNudge(nudgeFile.text, nudgeFile.name) : null;
  if (nudge?.category === "FOREIGN_ASSET") {
    issues.push(issue("OUT_OF_SCOPE", "stop", "Foreign-asset nudges need a CA (Schedule FA / Black Money Act)", [nudge.ref]));
  }

  if (filed?.stage === "DRAFT" && (intFile || nudgeFile)) {
    const notice = intFile ? CASE_FILES.intimation : CASE_FILES.nudge;
    issues.push(issue("DRAFT_HAS_NOTICE", "stop", `${CASE_FILES.itr} is marked as a draft, but the case also has ${notice}. A notice only follows a filed return; check which return this is`, [CASE_FILES.itr, notice]));
  }

  let answers: Record<string, string> = {};
  const answersFile = byName.get(CASE_FILES.answers);
  if (answersFile) {
    try {
      answers = JSON.parse(answersFile.text) as Record<string, string>;
    } catch {
      issues.push(issue("FILE_UNREADABLE", "warn", "answers.json is not valid JSON and was ignored", [answersFile.name]));
    }
  }

  const pans = new Map<string, string>();
  if (filed) pans.set(CASE_FILES.itr, filed.pan);
  if (form26as) pans.set(CASE_FILES.form26as, form26as.pan);
  if (intimation) pans.set(CASE_FILES.intimation, intimation.pan);
  for (const f of form16) pans.set(f.file, f.pan);
  if (new Set(pans.values()).size > 1) {
    const reference = filed?.pan ?? [...pans.values()][0];
    const differing = [...pans].filter(([, p]) => p !== reference).map(([f]) => f);
    issues.push(issue("PAN_MISMATCH", "stop", `PAN in ${differing.join(", ")} does not match the return (${maskPan(reference ?? "")})`, [...pans.keys()]));
  }
  const ays = [form26as?.ay, intimation?.ay, ...form16.map((f) => f.ay)].filter((a): a is string => Boolean(a));
  if (ays.some((a) => a !== "2026-27")) {
    issues.push(issue("AY_MISMATCH", "stop", `Only AY 2026-27 is in scope; found ${[...new Set(ays)].join(", ")}`, []));
  }

  const fileHashes = Object.fromEntries(files.map((f) => [f.name, createHash("sha256").update(f.text).digest("hex")]));
  return { caseId, asOf, filed, form26as, ais, form16, intimation, nudge, answers, issues, fileHashes };
}

export const maskPan = (pan: string): string => (pan.length === 10 ? `${pan.slice(0, 5)}****${pan.slice(9)}` : pan);
