export const CASE = {
  id: "employer-default",
  asOf: "2026-12-15",
  rows: "D3",
  question: "Case employer-default: what should I do about this intimation?",
  headline: "Don’t pay ₹33,060 of the ₹33,060 demand: it comes from TDS credit that should be yours.",
  reason: "Form 16 shows the tax was deducted, but the deductor has not deposited or reported it, so it is missing from Form 26AS.",
  tools: ["load_case", "reconcile_tds", "reconcile_income", "replay_intimation", "decide_actions"],
  kpis: [
    { label: "Demand raised", value: "₹33,060" },
    { label: "Disputed", value: "₹33,060" },
    { label: "Agreed / to pay", value: "₹0" },
    { label: "Next deadline", value: "2026-12-25" },
  ],
};

export type RowReason = "matches" | "primary" | "follows";

export const INTIMATION_ROWS: { label: string; filed: number; cpc: number; engine: number; reason: string; kind: RowReason; ref: string }[] = [
  { label: "Total tax and cess", filed: 117000, cpc: 117000, engine: 117000, reason: "Matches", kind: "matches", ref: "intimation.txt#row:totalTax" },
  { label: "TDS", filed: 117000, cpc: 87750, engine: 87750, reason: "Deductor default", kind: "primary", ref: "26as.txt#L12" },
  { label: "Interest u/s 234B", filed: 0, cpc: 2340, engine: 2340, reason: "Follows from above", kind: "follows", ref: "intimation.txt#row:interest234B" },
  { label: "Interest u/s 234C", filed: 0, cpc: 1470, engine: 1470, reason: "Follows from above", kind: "follows", ref: "intimation.txt#row:interest234C" },
  { label: "Amount payable", filed: 0, cpc: 33060, engine: 33060, reason: "Follows from above", kind: "follows", ref: "intimation.txt#row:amountPayable" },
];

export type StepState = "approved" | "awaiting" | "blocked";

export const STEPS: { id: string; tool: string; why: string; when: string; state: StepState; undo: boolean }[] = [
  {
    id: "S1",
    tool: "send_employer_email",
    why: "Ask Acme Analytics Pvt Ltd to file a TDS correction statement so the credit of ₹29,250 appears in Form 26AS.",
    when: "By 2026-12-25.",
    state: "approved",
    undo: true,
  },
  {
    id: "S2",
    tool: "respond_outstanding_demand",
    why: "Tax was deducted from your income (s.205); a demand from the deductor’s default cannot be enforced against you. Disagree for the disputed part.",
    when: "By 2026-12-25.",
    state: "awaiting",
    undo: true,
  },
  {
    id: "S3",
    tool: "file_rectification",
    why: "Request a rectification so CPC gives the TDS credit and cancels the disputed demand.",
    when: "Waits until Form 26AS shows the corrected TDS from the deductor.",
    state: "blocked",
    undo: false,
  },
];

export const FILES = [
  { name: "intimation.txt", what: "Section 143(1) intimation", figure: "₹33,060 payable", ref: "row:amountPayable" },
  { name: "itr.json", what: "Filed return, ITR-1", figure: "₹1,17,000 TDS claimed", ref: "/ITR/ITR1/TaxPaid" },
  { name: "form16-acme.txt", what: "Form 16 from Acme Analytics", figure: "₹1,17,000 deducted", ref: "L9 to L12" },
  { name: "26as.txt", what: "Form 26AS", figure: "₹87,750 credited", ref: "L8" },
  { name: "ais.csv", what: "Annual information statement", figure: "₹25,000 interest", ref: "row1" },
];

export const QUARTERS = [
  { q: "Q1", form16: 29250, as26: 29250, ref: "26as.txt#L10" },
  { q: "Q2", form16: 29250, as26: 29250, ref: "26as.txt#L11" },
  { q: "Q3", form16: 29250, as26: 29250, ref: "26as.txt#L12" },
  { q: "Q4", form16: 29250, as26: 0, ref: "form16-acme.txt#L12" },
];

export const APPROVAL = {
  tool: "respond_outstanding_demand",
  risk: "Destructive",
  args: [
    ["demandId", "\"2026DM0004471\""],
    ["choice", "\"DISAGREE\""],
    ["disputedAmount", "33060"],
    ["agreedAmount", "0"],
  ],
};
