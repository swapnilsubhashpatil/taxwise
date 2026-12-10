import type { Form16, Form16Quarter, Issue, Quarter } from "../domain/caseModel.ts";
import { parseAmount } from "../domain/money.ts";
import { fig, type Figure } from "../domain/refs.ts";
import { type ParseResult, issue } from "./parseResult.ts";

export function parseForm16(text: string, file: string): ParseResult<Form16> {
  const issues: Issue[] = [];
  const fields = new Map<string, { value: string; at: string }>();
  const quarters: Form16Quarter[] = [];

  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    const at = `${file}#L${i + 1}`;
    const q = /^Q([1-4])\s*\|(.+)$/i.exec(line);
    if (q) {
      const [receipt = "", paid = "", deducted = "", deposited = ""] = q[2]!.split("|").map((c) => c.trim());
      const amounts = [paid, deducted, deposited].map(parseAmount);
      if (amounts.some((a) => a === null)) {
        issues.push(issue("FILE_UNREADABLE", "warn", "Unreadable Form 16 quarter row", [at]));
        return;
      }
      quarters.push({
        quarter: Number(q[1]) as Quarter,
        receipt,
        amountPaid: fig(amounts[0]!, at),
        taxDeducted: fig(amounts[1]!, at),
        taxDeposited: fig(amounts[2]!, at),
      });
      return;
    }
    const kv = /^([^:|]+):\s*(.+)$/.exec(line);
    if (kv) fields.set(kv[1]!.trim().toLowerCase(), { value: kv[2]!.trim(), at });
  });

  const get = (key: string) => fields.get(key);
  const money = (key: string): Figure => {
    const f = get(key);
    const value = f ? parseAmount(f.value) : null;
    if (value === null) {
      issues.push(issue("FIELD_MISSING", "stop", `Form 16 is missing "${key}"`, [file]));
      return fig(0, file);
    }
    return fig(value, f!.at);
  };

  const tan = (get("tan")?.value ?? "").toUpperCase();
  const pan = (get("employee pan")?.value ?? "").toUpperCase();
  if (!tan) issues.push(issue("FIELD_MISSING", "stop", "Form 16 is missing the employer TAN", [file]));
  if (!pan) issues.push(issue("FIELD_MISSING", "stop", "Form 16 is missing the employee PAN", [file]));

  const value: Form16 = {
    file,
    tan,
    employer: get("employer")?.value ?? "",
    pan,
    ay: get("assessment year")?.value ?? "",
    quarters,
    grossSalary: money("gross salary"),
    standardDeduction: money("standard deduction 16(ia)"),
    regime: /old/i.test(get("regime")?.value ?? "") ? "OLD" : "NEW",
  };
  return issues.some((i) => i.severity === "stop") ? { ok: false, issues } : { ok: true, value, issues };
}
