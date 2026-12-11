import type { CaseFile } from "../parsers/assembleCase.ts";
import { looksLikeInstruction } from "../parsers/parseResult.ts";

export interface SourceRow {
  ref: string;
  text: string;
  withheld: boolean;
}

export function resolveRef(files: CaseFile[], ref: string): SourceRow {
  const [name = "", locator = ""] = ref.split("#");
  if (name === "engine") return { ref, text: `Computed by the engine (${locator}).`, withheld: false };
  const file = files.find((f) => f.name === name);
  if (!file) return { ref, text: "Unresolved: file not in this case.", withheld: false };
  const lines = file.text.split(/\r?\n/);

  let text: string | undefined;
  const line = /^L(\d+)$/.exec(locator);
  const row = /^row(\d+)$/.exec(locator);
  const table = /^row:([A-Za-z0-9]+)/.exec(locator);
  if (line) text = lines[Number(line[1]) - 1];
  else if (row) text = lines.filter((l) => l.trim() !== "")[Number(row[1])];
  else if (table) text = lines.find((l) => l.includes("|") && normaliseKey(l.split("|")[0]!) === table[1]!.toLowerCase());
  else if (locator.startsWith("/")) text = jsonPointer(file.text, locator);
  else if (locator === "adjusted245") text = lines.find((l) => /adjusted u\/s 245/i.test(l));

  if (text === undefined) return { ref, text: "Unresolved: locator not found.", withheld: false };
  if (looksLikeInstruction(text)) return { ref, text: "[withheld: instruction-like text in the source file]", withheld: true };
  return { ref, text: text.trim(), withheld: false };
}

const ROW_ALIASES: Record<string, string> = {
  incomefromsalaries: "salary", incomefromothersources: "othersources", grosstotalincome: "grosstotalincome",
  deductionsunderchaptervia: "chaptervia", totalincome: "totalincome", taxontotalincome: "taxonincome",
  rebateus87a: "rebate87a", taxafterrebate: "taxafterrebate", healthandeducationcess: "cess", totaltaxandcess: "totaltax",
  interestus234a: "interest234a", interestus234b: "interest234b", interestus234c: "interest234c", feeus234f: "fee234f",
  totaltaxinterestandfee: "totaltaxinterestfee", tds: "tds", tcs: "tcs", advancetax: "advancetax",
  selfassessmenttax: "selfassessmenttax", totaltaxespaid: "totaltaxespaid", interestus244a: "interest244a",
  amountpayable: "amountpayable", refund: "refund",
};

const normaliseKey = (label: string) => ROW_ALIASES[label.toLowerCase().replace(/[^a-z0-9]/g, "")] ?? "";

function jsonPointer(text: string, pointer: string): string | undefined {
  try {
    let node: unknown = JSON.parse(text);
    for (const part of pointer.split("/").slice(1)) {
      if (node === null || typeof node !== "object") return undefined;
      node = (node as Record<string, unknown>)[part];
    }
    return node === undefined ? undefined : `${pointer} = ${JSON.stringify(node)}`;
  } catch {
    return undefined;
  }
}
