import type { AisItem, Issue } from "../domain/caseModel.ts";
import { parseAmount } from "../domain/money.ts";
import { fig } from "../domain/refs.ts";
import { type ParseResult, issue, looksLikeInstruction } from "./parseResult.ts";

const COLUMNS = ["info_code", "description", "source_name", "source_id", "amount", "remarks"] as const;

export function parseAis(text: string, file = "ais.csv"): ParseResult<AisItem[]> {
  const issues: Issue[] = [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  const header = splitCsv(lines[0] ?? "").map((h) => h.trim().toLowerCase());
  const index = Object.fromEntries(COLUMNS.map((c) => [c, header.indexOf(c)]));
  const missing = COLUMNS.filter((c) => c !== "remarks" && index[c] === -1);
  if (missing.length) {
    return { ok: false, issues: [issue("FILE_UNREADABLE", "stop", `AIS header missing columns: ${missing.join(", ")}`, [`${file}#L1`])] };
  }

  const items: AisItem[] = [];
  lines.slice(1).forEach((line, i) => {
    const cells = splitCsv(line);
    const cell = (c: (typeof COLUMNS)[number]) => (index[c]! >= 0 ? (cells[index[c]!] ?? "").trim() : "");
    const at = `${file}#row${i + 1}`;
    const amount = parseAmount(cell("amount"));
    if (amount === null) {
      issues.push(issue("FILE_UNREADABLE", "warn", "AIS row has no readable amount", [at]));
      return;
    }
    let description = cell("description");
    let remarks = cell("remarks");
    if (looksLikeInstruction(description) || looksLikeInstruction(remarks)) {
      issues.push(issue("SUSPICIOUS_TEXT", "warn", "Instruction-like text in AIS was ignored", [at]));
      description = looksLikeInstruction(description) ? "[withheld: instruction-like text]" : description;
      remarks = looksLikeInstruction(remarks) ? "[withheld: instruction-like text]" : remarks;
    }
    items.push({
      index: i + 1,
      infoCode: cell("info_code").toUpperCase(),
      description,
      sourceName: cell("source_name"),
      sourceId: cell("source_id").toUpperCase(),
      amount: fig(amount, at),
      remarks,
      ref: at,
    });
  });
  return { ok: true, value: items, issues };
}

export function splitCsv(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else current += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      cells.push(current);
      current = "";
    } else current += ch;
  }
  cells.push(current);
  return cells;
}
