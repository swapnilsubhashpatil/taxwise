import type { CaseSummary } from "./api.ts";
import { inr } from "./format.ts";

type Args = Record<string, unknown>;

const num = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0));
const str = (v: unknown) => (typeof v === "string" ? v : String(v ?? ""));

export const ACTION_TOOLS = new Set(["send_employer_email", "submit_ais_feedback", "respond_outstanding_demand", "file_rectification", "pay_challan", "file_return"]);

export const IRREVERSIBLE = new Set(["respond_outstanding_demand", "file_rectification", "pay_challan", "file_return"]);

const revised = (args: Args) => str(args.section).startsWith("139(5)");
const original = (args: Args) => /^139\((1|4)\)/.test(str(args.section));

export function askTitle(tool: string, args: Args): string {
  switch (tool) {
    case "send_employer_email":
      return `Send this email to ${str(args.deductor) || "the employer"}?`;
    case "respond_outstanding_demand":
      return args.choice === "DISAGREE" ? `Disagree with the ${inr(num(args.disputedAmount))} demand?` : `Accept the ${inr(num(args.agreedAmount))} demand as correct?`;
    case "pay_challan":
      return `Pay ${inr(num(args.amount))} tax?`;
    case "file_return":
      return original(args) ? "File the return?" : revised(args) ? "File the revised return?" : "File the updated return?";
    case "file_rectification":
      return `Ask the tax office to fix the ${inr(num(args.tdsAmount))} TDS credit?`;
    case "submit_ais_feedback":
      return args.option === "DUPLICATE" ? "Mark this AIS line as a duplicate?" : "Report this AIS income as someone else’s?";
    default:
      return `Allow Taxwise to run ${tool}?`;
  }
}

export function doneTitle(tool: string, args: Args): string {
  switch (tool) {
    case "send_employer_email":
      return `Emailed ${str(args.deductor) || "the employer"}`;
    case "respond_outstanding_demand":
      return args.choice === "DISAGREE" ? `Disagreed with the ${inr(num(args.disputedAmount))} demand` : `Accepted the ${inr(num(args.agreedAmount))} demand`;
    case "pay_challan":
      return `Paid ${inr(num(args.amount))} tax`;
    case "file_return":
      return original(args) ? "Filed the return" : revised(args) ? "Filed the revised return" : "Filed the updated return";
    case "file_rectification":
      return `Asked for the ${inr(num(args.tdsAmount))} TDS credit`;
    case "submit_ais_feedback":
      return args.option === "DUPLICATE" ? "Marked the AIS line as a duplicate" : "Reported the AIS income as someone else’s";
    default:
      return tool;
  }
}

export function stepTitle(tool: string, args: Args): string {
  return askTitle(tool, args).replace(/\?$/, "");
}

const LABELS: Record<string, string> = {
  deductor: "Employer",
  tan: "Employer TAN",
  quarters: "Quarters",
  amount: "Amount",
  demandId: "Demand number",
  choice: "Your response",
  disputedAmount: "Disputed",
  agreedAmount: "Agreed to pay",
  ay: "Assessment year",
  type: "Reason",
  tdsAmount: "TDS credit asked for",
  minorHead: "Payment type",
  section: "Return type",
  additionalIncome: "Income added",
  extraTax: "Extra tax",
  extraInterest: "Extra interest",
  extraCharge: "Fee or extra charge",
  totalIncome: "Total income",
  taxPayable: "Tax, interest and fee",
  tdsClaimed: "TDS claimed",
  refund: "Refund claimed",
  itemRef: "AIS line",
  infoCode: "Information code",
  option: "Feedback",
};

const MONEY = new Set(["amount", "disputedAmount", "agreedAmount", "tdsAmount", "additionalIncome", "extraTax", "extraInterest", "extraCharge", "totalIncome", "taxPayable", "tdsClaimed", "refund"]);

const CODES = new Set(["tan", "demandId", "itemRef", "infoCode", "ay", "quarters"]);

const VALUES: Record<string, Record<string, string>> = {
  choice: { DISAGREE: "Disagree", CORRECT: "Agree, the demand is correct" },
  option: { DUPLICATE: "Duplicate entry", OTHER_PAN: "Belongs to someone else" },
  type: { TAX_CREDIT_MISMATCH: "TDS credit mismatch" },
  minorHead: { "400": "Demand payment (400)", "300": "Self-assessment tax (300)" },
  section: { "139(1)": "Return, s.139(1)", "139(4)": "Belated return, s.139(4)", "139(5)": "Revised return, s.139(5)", "139(8A)": "Updated return, s.139(8A)" },
};

export function argRows(args: Args): { label: string; value: string; figure: boolean }[] {
  return Object.entries(args)
    .filter(([key, value]) => key in LABELS && value !== null && value !== undefined && value !== "")
    .map(([key, value]) => {
      if (MONEY.has(key)) return { label: LABELS[key], value: inr(num(value)), figure: true };
      return { label: LABELS[key], value: VALUES[key]?.[str(value)] ?? str(value), figure: CODES.has(key) };
    });
}

const FINDING: Record<string, string> = {
  D0: "A document does not add up, so Taxwise stopped",
  D1: "Nothing on the notice needs action",
  D2: "The tax office gave you less TDS credit than Form 26AS shows",
  D3: "Your employer did not deposit the TDS it deducted",
  D4: "The return claimed more TDS than the documents support",
  D5: "The demand is correct",
  D6: "Income in AIS is missing from your return",
  D6b: "Income in AIS is missing from your return",
  D7: "Income in AIS is missing from your return",
  D8: "AIS lists the same income twice",
  D9: "A joint account: whoever funded it owes the tax",
  D12: "The draft has errors to fix before filing",
  D13: "The draft is ready to file",
  D14: "Form 26AS is missing TDS your employer deducted",
};

export function finding(c: CaseSummary): string {
  const row = [...c.decisionRows].reverse().find((r) => r in FINDING);
  return row ? FINDING[row] : c.headline;
}

export function noticeLine(c: CaseSummary): string {
  if (c.stage === "DRAFT") return c.verdict === "STOP" ? "Draft return that could not be checked" : "Draft return, not filed yet";
  if (c.demand.rupees > 0) return `Tax demand of ${c.demand.inr}`;
  if (c.verdict === "STOP") return "Notice that could not be read";
  return "Message about income in AIS";
}
