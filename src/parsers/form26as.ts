import type { Form26as, Issue, Tds26asRow } from "../domain/caseModel.ts";
import { fyQuarter, parseDate } from "../domain/dates.ts";
import { parseAmount } from "../domain/money.ts";
import { fig } from "../domain/refs.ts";
import { type ParseResult, issue, looksLikeInstruction } from "./parseResult.ts";

export function parseForm26as(text: string, file = "26as.txt"): ParseResult<Form26as> {
  const issues: Issue[] = [];
  const rows: Tds26asRow[] = [];
  let pan = "";
  let ay = "";
  let deductor: { name: string; tan: string } | null = null;

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const at = `${file}#L${i + 1}`;
    const panMatch = /Permanent Account Number \(PAN\)\s*\^?\s*([A-Z]{5}[0-9]{4}[A-Z])/i.exec(line);
    if (panMatch) pan = panMatch[1]!.toUpperCase();
    const ayMatch = /Assessment Year\s*\^?\s*(\d{4}-\d{2})/i.exec(line);
    if (ayMatch) ay = ayMatch[1]!;
    if (!line.includes("^")) return;

    const cells = line.split("^").map((c) => c.trim());
    if (cells[0] !== "" && /^\d+$/.test(cells[0]!) && /^[A-Z]{4}\d{5}[A-Z]$/i.test(cells[2] ?? "")) {
      deductor = { name: cells[1]!, tan: cells[2]!.toUpperCase() };
      return;
    }
    if (cells[0] === "" && /^\d+$/.test(cells[1] ?? "") && deductor) {
      const [, , section = "", dateText = "", status = "", , remarks = "", paid = "", deducted = "", deposited = ""] = cells;
      const date = parseDate(dateText);
      const amounts = [paid, deducted, deposited].map(parseAmount);
      if (!date || amounts.some((a) => a === null)) {
        issues.push(issue("FILE_UNREADABLE", "warn", `Unreadable 26AS transaction row`, [at]));
        return;
      }
      const suspicious = looksLikeInstruction(remarks);
      if (suspicious) issues.push(issue("SUSPICIOUS_TEXT", "warn", "Instruction-like text in a 26AS remark was ignored", [at]));
      rows.push({
        tan: deductor.tan,
        deductor: deductor.name,
        section,
        date,
        quarter: fyQuarter(date),
        status: status.toUpperCase(),
        amountCredited: fig(amounts[0]!, at),
        taxDeducted: fig(amounts[1]!, at),
        taxDeposited: fig(amounts[2]!, at),
        remarks: suspicious ? "[withheld: instruction-like text]" : remarks,
      });
    }
  });

  if (!pan) issues.push(issue("FIELD_MISSING", "stop", "PAN not found in 26AS header", [file]));
  return issues.some((i) => i.severity === "stop") ? { ok: false, issues } : { ok: true, value: { pan, ay, rows }, issues };
}

export function creditableTds(row: Tds26asRow): number {
  if (row.status === "F" || row.status === "P") return row.taxDeducted.value;
  if (row.status === "O") return Math.min(row.taxDeducted.value, row.taxDeposited.value);
  return 0;
}
