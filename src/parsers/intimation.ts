import type { Intimation, IntimationRow, IntimationRowKey, Issue } from "../domain/caseModel.ts";
import { parseDate } from "../domain/dates.ts";
import { parseAmount } from "../domain/money.ts";
import { fig } from "../domain/refs.ts";
import { type ParseResult, issue } from "./parseResult.ts";

export const INTIMATION_ROWS: [IntimationRowKey, string][] = [
  ["salary", "Income from Salaries"],
  ["otherSources", "Income from Other Sources"],
  ["grossTotalIncome", "Gross Total Income"],
  ["chapterVIA", "Deductions under Chapter VI-A"],
  ["totalIncome", "Total Income"],
  ["taxOnIncome", "Tax on Total Income"],
  ["rebate87A", "Rebate u/s 87A"],
  ["taxAfterRebate", "Tax after Rebate"],
  ["cess", "Health and Education Cess"],
  ["totalTax", "Total Tax and Cess"],
  ["interest234A", "Interest u/s 234A"],
  ["interest234B", "Interest u/s 234B"],
  ["interest234C", "Interest u/s 234C"],
  ["fee234F", "Fee u/s 234F"],
  ["totalTaxInterestFee", "Total Tax, Interest and Fee"],
  ["tds", "TDS"],
  ["tcs", "TCS"],
  ["advanceTax", "Advance Tax"],
  ["selfAssessmentTax", "Self Assessment Tax"],
  ["totalTaxesPaid", "Total Taxes Paid"],
  ["interest244A", "Interest u/s 244A"],
  ["amountPayable", "Amount Payable"],
  ["refund", "Refund"],
];

const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const LABEL_TO_KEY = new Map(INTIMATION_ROWS.map(([key, label]) => [normalise(label), key]));

export function parseIntimation(text: string, file = "intimation.txt"): ParseResult<Intimation> {
  const issues: Issue[] = [];
  const header = new Map<string, string>();
  const rows: Intimation["rows"] = {};

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line.includes("|")) {
      const [label = "", taxpayer = "", cpc = ""] = line.split("|").map((c) => c.trim());
      const key = LABEL_TO_KEY.get(normalise(label));
      if (!key) continue;
      const a = parseAmount(taxpayer);
      const b = parseAmount(cpc);
      if (a === null || b === null) {
        issues.push(issue("FILE_UNREADABLE", "warn", `Unreadable intimation row "${label}"`, [`${file}#row:${key}`]));
        continue;
      }
      const at = `${file}#row:${key}`;
      rows[key] = { key, label, taxpayer: fig(a, `${at}/taxpayer`), cpc: fig(b, `${at}/cpc`) } satisfies IntimationRow;
      continue;
    }
    const kv = /^([^:]+):\s*(.+)$/.exec(line);
    if (kv) header.set(kv[1]!.trim().toLowerCase(), kv[2]!.trim());
  }

  const filedOn = parseDate(header.get("date of filing") ?? "");
  const issuedOn = parseDate(header.get("date of intimation") ?? "");
  const pan = (header.get("pan") ?? "").toUpperCase();
  if (!pan) issues.push(issue("FIELD_MISSING", "stop", "Intimation PAN missing", [file]));
  if (!filedOn || !issuedOn) issues.push(issue("FIELD_MISSING", "stop", "Intimation dates missing (Date of filing / Date of intimation)", [file]));
  if (!rows.totalIncome || !rows.tds) issues.push(issue("FIELD_MISSING", "stop", "Intimation table must include Total Income and TDS rows", [file]));

  let adjustment245: Intimation["adjustment245"] = null;
  const adj = header.get("adjusted u/s 245");
  if (adj) {
    const m = /^(.+?)\s*\(AY\s*(\d{4}-\d{2})\)/i.exec(adj);
    const amount = parseAmount(m?.[1] ?? adj);
    if (amount !== null) adjustment245 = { amount: fig(amount, `${file}#adjusted245`), ay: m?.[2] ?? "" };
  }

  if (issues.some((i) => i.severity === "stop")) return { ok: false, issues };
  return {
    ok: true,
    issues,
    value: {
      pan,
      ay: header.get("assessment year") ?? "",
      filedOn: filedOn!,
      issuedOn: issuedOn!,
      section: header.get("section") ?? "139(1)",
      demandId: header.get("demand id") ?? null,
      rows,
      adjustment245,
    },
  };
}
