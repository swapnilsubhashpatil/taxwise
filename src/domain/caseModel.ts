import type { IsoDate } from "./dates.ts";
import type { Figure, Ref } from "./refs.ts";

export type Regime = "NEW" | "OLD";
export type Quarter = 1 | 2 | 3 | 4;

export interface Issue {
  code: IssueCode;
  severity: "stop" | "warn";
  message: string;
  refs: Ref[];
}

export type IssueCode =
  | "FILE_MISSING"
  | "FILE_UNREADABLE"
  | "FIELD_MISSING"
  | "PAN_MISMATCH"
  | "AY_MISMATCH"
  | "OUT_OF_SCOPE"
  | "DRAFT_HAS_NOTICE"
  | "SUSPICIOUS_TEXT";

export interface Employer {
  tan: string;
  name: string;
  grossSalary: Figure;
  tdsClaimed: Figure;
}

export interface OtherTds {
  tan: string;
  name: string;
  section: string;
  amountCredited: Figure;
  tdsClaimed: Figure;
}

export interface TaxPayment {
  kind: "ADVANCE" | "SELF_ASSESSMENT";
  date: IsoDate;
  amount: Figure;
}

export interface FiledReturn {
  stage: "FILED" | "DRAFT";
  pan: string;
  name: string;
  ay: string;
  section: "139(1)" | "139(4)" | "139(5)";
  regime: Regime;
  employers: Employer[];
  standardDeduction: Figure;
  incomeFromSalary: Figure;
  otherSources: { interestSavings: Figure; interestDeposits: Figure; dividends: Figure; other: Figure };
  chapterVIA: { section80C: Figure; section80D: Figure; section80TTA: Figure; other: Figure };
  totalIncome: Figure;
  taxOnIncome: Figure;
  rebate87A: Figure;
  cess: Figure;
  interest: { s234A: Figure; s234B: Figure; s234C: Figure; fee234F: Figure };
  otherTds: OtherTds[];
  payments: TaxPayment[];
  refundClaimed: Figure;
  balancePayable: Figure;
}

export interface Tds26asRow {
  tan: string;
  deductor: string;
  section: string;
  date: IsoDate;
  quarter: Quarter;
  status: "F" | "P" | "U" | "O" | string;
  amountCredited: Figure;
  taxDeducted: Figure;
  taxDeposited: Figure;
  remarks: string;
}

export interface Form26as {
  pan: string;
  ay: string;
  rows: Tds26asRow[];
}

export interface AisItem {
  index: number;
  infoCode: string;
  description: string;
  sourceName: string;
  sourceId: string;
  amount: Figure;
  remarks: string;
  ref: Ref;
}

export interface Form16Quarter {
  quarter: Quarter;
  receipt: string;
  amountPaid: Figure;
  taxDeducted: Figure;
  taxDeposited: Figure;
}

export interface Form16 {
  file: string;
  tan: string;
  employer: string;
  pan: string;
  ay: string;
  quarters: Form16Quarter[];
  grossSalary: Figure;
  standardDeduction: Figure;
  regime: Regime;
}

export type IntimationRowKey =
  | "salary" | "otherSources" | "grossTotalIncome" | "chapterVIA" | "totalIncome"
  | "taxOnIncome" | "rebate87A" | "taxAfterRebate" | "cess" | "totalTax"
  | "interest234A" | "interest234B" | "interest234C" | "fee234F" | "totalTaxInterestFee"
  | "tds" | "tcs" | "advanceTax" | "selfAssessmentTax" | "totalTaxesPaid"
  | "interest244A" | "amountPayable" | "refund";

export interface IntimationRow {
  key: IntimationRowKey;
  label: string;
  taxpayer: Figure;
  cpc: Figure;
}

export interface Intimation {
  pan: string;
  ay: string;
  filedOn: IsoDate;
  issuedOn: IsoDate;
  section: string;
  demandId: string | null;
  rows: Partial<Record<IntimationRowKey, IntimationRow>>;
  adjustment245: { amount: Figure; ay: string } | null;
}

export interface Nudge {
  text: string;
  category: "AIS_MISMATCH" | "DEDUCTION" | "FOREIGN_ASSET" | "OTHER";
  ref: Ref;
}

export interface CaseModel {
  caseId: string;
  asOf: IsoDate;
  filed: FiledReturn | null;
  form26as: Form26as | null;
  ais: AisItem[];
  form16: Form16[];
  intimation: Intimation | null;
  nudge: Nudge | null;
  answers: Record<string, string>;
  issues: Issue[];
  fileHashes: Record<string, string>;
}
