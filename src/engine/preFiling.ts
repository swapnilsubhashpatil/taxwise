import type { CaseModel, IntimationRowKey, TaxPayment } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { roundToNearest } from "../domain/money.ts";
import { fig, sumFigures, type Figure } from "../domain/refs.ts";
import { INTIMATION_ROWS } from "../parsers/intimation.ts";
import { computeLiability, type Liability } from "./liability.ts";
import type { ReasonCode } from "./reasonCodes.ts";
import type { IncomeReconciliation } from "./reconcileIncome.ts";
import type { TdsReconciliation } from "./reconcileTds.ts";
import { detectClaimReasons, reasonsForRow, ROW_TOLERANCE, taxInputFromReturn, type Replay, type Variance } from "./replayIntimation.ts";
import { AY_2026_27 as RULES } from "./rules/ay2026-27.ts";
import { computeTax, taxForTotalIncome, type TaxResult } from "./tax.ts";

export interface Fix {
  code: ReasonCode;
  what: string;
  drafted: Figure;
  corrected: Figure;
}

export interface PreFiling {
  filingOn: IsoDate;
  section: "139(1)" | "139(4)";
  deadline: IsoDate;
  windowClosed: boolean;
  fixes: Fix[];
  /** What CPC would compute if the draft were filed unchanged on filingOn. */
  ifFiledAsIs: { demand: Figure; refund: Figure; refundDrafted: Figure };
  /** The return after every fix. */
  corrected: {
    tax: TaxResult;
    liability: Liability;
    totalIncome: Figure;
    taxPayable: Figure;
    tdsClaimed: Figure;
    toPay: Figure;
    refund: Figure;
    incomeAdded: Figure;
  };
  /** Demand still expected after filing the corrected return, until the deductor fixes Form 26AS. */
  tdsAtRisk: Figure;
  /** Part of the corrected refund CPC would hold back for the same reason. */
  refundHeld: Figure;
  replay: Replay;
}

const DEDUCTOR_REASONS: ReasonCode[] = ["TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT", "TDS_UNMATCHED_IN_26AS"];
const ENGINE = "engine#preFiling";

/** Net position of a liability: positive is payable, negative is a refund. */
const net = (l: Liability) => l.amountPayable.value - l.refund.value;

const paidOn = (date: IsoDate, amount: number): TaxPayment[] =>
  amount > 0 ? [{ kind: "SELF_ASSESSMENT", date, amount: fig(amount, ENGINE) }] : [];

/**
 * Pre-filing check for a draft return: predicts the s.143(1) result if the draft were filed today,
 * lists what to fix, and prices the corrected return.
 */
export function preFilingCheck(c: CaseModel, tds: TdsReconciliation, income: IncomeReconciliation): PreFiling | null {
  const filed = c.filed;
  if (!filed || filed.stage !== "DRAFT") return null;

  const filingOn = c.asOf;
  const late = filingOn > RULES.dueDate139_1;
  const section = late ? "139(4)" : "139(1)";
  const deadline = late ? RULES.deadlines.belatedReturn : RULES.dueDate139_1;
  const input = taxInputFromReturn(filed);

  // 1. The return as drafted, once the balance it shows is paid with the return.
  const o = filed.otherSources;
  const v = filed.chapterVIA;
  const i = filed.interest;
  const other = sumFigures([o.interestSavings, o.interestDeposits, o.dividends, o.other]);
  const via = sumFigures([v.section80C, v.section80D, v.section80TTA, v.other]);
  const afterRebate = fig(filed.taxOnIncome.value - filed.rebate87A.value, ...filed.taxOnIncome.refs, ...filed.rebate87A.refs);
  const draftTotalTax = fig(roundToNearest(afterRebate.value + filed.cess.value, 10), ...afterRebate.refs, ...filed.cess.refs);
  const draftAdvance = sumFigures(filed.payments.filter((p) => p.kind === "ADVANCE").map((p) => p.amount));
  const draftSelf = sumFigures([...filed.payments.filter((p) => p.kind === "SELF_ASSESSMENT").map((p) => p.amount), filed.balancePayable]);
  const drafted: Partial<Record<IntimationRowKey, Figure>> = {
    salary: filed.incomeFromSalary,
    otherSources: other,
    grossTotalIncome: sumFigures([filed.incomeFromSalary, other]),
    chapterVIA: via,
    totalIncome: filed.totalIncome,
    taxOnIncome: filed.taxOnIncome,
    rebate87A: filed.rebate87A,
    taxAfterRebate: afterRebate,
    cess: filed.cess,
    totalTax: draftTotalTax,
    interest234A: i.s234A,
    interest234B: i.s234B,
    interest234C: i.s234C,
    fee234F: i.fee234F,
    totalTaxInterestFee: sumFigures([draftTotalTax, i.s234A, i.s234B, i.s234C, i.fee234F]),
    tds: tds.totalClaimed,
    advanceTax: draftAdvance,
    selfAssessmentTax: draftSelf,
    totalTaxesPaid: sumFigures([tds.totalClaimed, draftAdvance, draftSelf]),
    amountPayable: fig(0, ...filed.balancePayable.refs),
    refund: filed.refundClaimed,
  };

  // 2. What CPC would compute on that return: claims corrected, TDS credit only as Form 26AS supports.
  const asIsTax = computeTax(input);
  const asIs = computeLiability({
    tax: asIsTax,
    tdsCredit: tds.totalExpectedCredit,
    tcsCredit: fig(0),
    payments: [...filed.payments, ...paidOn(filingOn, filed.balancePayable.value)],
    filedOn: filingOn,
    determinedOn: filingOn,
    taxOnReturnedIncome: taxForTotalIncome(filed.totalIncome.value, filed.regime),
  });
  const predicted: Partial<Record<IntimationRowKey, Figure>> = {
    salary: asIsTax.incomeFromSalary,
    otherSources: asIsTax.otherSources,
    grossTotalIncome: asIsTax.grossTotalIncome,
    chapterVIA: asIsTax.chapterVIA,
    totalIncome: asIsTax.totalIncome,
    taxOnIncome: asIsTax.taxOnIncome,
    rebate87A: asIsTax.rebate87A,
    taxAfterRebate: asIsTax.taxAfterRebate,
    cess: asIsTax.cess,
    totalTax: asIsTax.totalTax,
    interest234A: asIs.interest234A,
    interest234B: asIs.interest234B,
    interest234C: asIs.interest234C,
    fee234F: asIs.fee234F,
    totalTaxInterestFee: asIs.totalTaxInterestFee,
    tds: tds.totalExpectedCredit,
    advanceTax: asIs.advanceTax,
    selfAssessmentTax: asIs.selfAssessmentTax,
    totalTaxesPaid: asIs.totalTaxesPaid,
    amountPayable: asIs.amountPayable,
    refund: asIs.refund,
  };

  const claimReasons = detectClaimReasons(filed);
  const tdsReasons = tds.byTan.filter((t) => t.shortfall.value > 0).map((t) => t.reason);
  const variances: Variance[] = [];
  for (const [key, label] of INTIMATION_ROWS) {
    const mine = drafted[key];
    const cpc = predicted[key];
    if (!mine || !cpc || Math.abs(mine.value - cpc.value) <= ROW_TOLERANCE) continue;
    variances.push({
      row: key,
      label,
      taxpayer: mine,
      cpc,
      engine: cpc,
      delta: fig(cpc.value - mine.value, ...cpc.refs, ...mine.refs),
      reasons: reasonsForRow(key, claimReasons, tdsReasons, false, late && mine.value === 0),
    });
  }
  const replay: Replay = {
    engineRows: predicted,
    variances,
    primaryReasons: [...new Set([...claimReasons, ...tdsReasons])],
    unexplainedRows: [],
    tdsCreditUsed: tds.totalExpectedCredit,
    tax: asIsTax,
    liability: asIs,
  };

  // 3. The corrected return: allowed claims, AIS income added, TDS claimed as the documents support.
  const tax = computeTax({ ...input, otherSources: [...input.otherSources, income.totalUnderReported] });
  const claims = tds.byTan.map((t) => {
    const keep = t.reason === "TDS_MATCHED" || DEDUCTOR_REASONS.includes(t.reason);
    return { t, claim: keep ? t.claimed : fig(t.creditable26as.value, ...t.creditable26as.refs, ...t.claimed.refs) };
  });
  const tdsClaimed = sumFigures(claims.map((x) => x.claim));
  const liability = computeLiability({
    tax,
    tdsCredit: tdsClaimed,
    tcsCredit: fig(0),
    payments: filed.payments,
    filedOn: filingOn,
    determinedOn: filingOn,
    taxOnReturnedIncome: tax.totalTax.value,
  });
  const cpcCredit = sumFigures(claims.map((x) => fig(Math.min(x.claim.value, x.t.creditable26as.value), ...x.claim.refs, ...x.t.creditable26as.refs)));
  const afterFiling = computeLiability({
    tax,
    tdsCredit: cpcCredit,
    tcsCredit: fig(0),
    payments: [...filed.payments, ...paidOn(filingOn, liability.amountPayable.value)],
    filedOn: filingOn,
    determinedOn: filingOn,
    taxOnReturnedIncome: tax.totalTax.value,
  });
  const tdsAtRisk = fig(afterFiling.amountPayable.value, ...tdsClaimed.refs, ...cpcCredit.refs);
  const refundHeld = fig(Math.max(0, liability.refund.value - afterFiling.refund.value), ...liability.refund.refs);

  const fixes: Fix[] = [];
  if (claimReasons.includes("DOUBLE_STANDARD_DEDUCTION")) {
    fixes.push({ code: "DOUBLE_STANDARD_DEDUCTION", what: "Standard deduction", drafted: filed.standardDeduction, corrected: tax.standardDeduction });
  }
  for (const code of ["DEDUCTION_NOT_ALLOWED_NEW_REGIME", "DEDUCTION_ABOVE_LIMIT"] as const) {
    if (claimReasons.includes(code)) fixes.push({ code, what: "Deductions under Chapter VI-A", drafted: via, corrected: tax.chapterVIA });
  }
  if (income.totalUnderReported.value > 0) {
    fixes.push({ code: "INCOME_NOT_REPORTED", what: "Income from other sources", drafted: other, corrected: tax.otherSources });
  }
  for (const { t, claim } of claims) {
    if (t.reason === "TDS_OVER_CLAIMED" || t.reason === "TDS_UNDER_CLAIMED") fixes.push({ code: t.reason, what: `TDS claimed from ${t.name}`, drafted: t.claimed, corrected: claim });
  }
  const draftCharges = i.s234A.value + i.s234B.value + i.s234C.value + i.fee234F.value;
  const charges = liability.interest234A.value + liability.interest234B.value + liability.interest234C.value + liability.fee234F.value;
  const feeWrong = Math.abs(i.fee234F.value - liability.fee234F.value) > ROW_TOLERANCE;
  const clean = fixes.length === 0;
  const off = (x: number, y: number) => Math.abs(x - y) > ROW_TOLERANCE;
  const draftNet = filed.balancePayable.value - filed.refundClaimed.value;
  if (clean && (off(filed.totalIncome.value, tax.totalIncome.value) || off(draftTotalTax.value, tax.totalTax.value))) {
    fixes.push({ code: "ARITHMETIC_CORRECTION", what: "Total income and tax", drafted: filed.totalIncome, corrected: tax.totalIncome });
  } else if (feeWrong || (clean && off(draftCharges, charges))) {
    fixes.push({
      code: late ? "LATE_FILING_INTEREST_FEE" : "ARITHMETIC_CORRECTION",
      what: "Interest and fee",
      drafted: fig(draftCharges, ...i.s234A.refs, ...i.s234B.refs, ...i.s234C.refs, ...i.fee234F.refs),
      corrected: fig(charges, "engine#interest", "engine#fee234F"),
    });
  } else if (clean && off(draftNet, net(liability))) {
    fixes.push({
      code: "ARITHMETIC_CORRECTION",
      what: "Balance payable or refund",
      drafted: fig(draftNet, ...filed.balancePayable.refs, ...filed.refundClaimed.refs),
      corrected: fig(net(liability), ...liability.amountPayable.refs),
    });
  }

  return {
    filingOn,
    section,
    deadline,
    windowClosed: filingOn > RULES.deadlines.belatedReturn,
    fixes,
    ifFiledAsIs: {
      demand: asIs.amountPayable,
      refund: asIs.refund,
      refundDrafted: filed.refundClaimed,
    },
    corrected: {
      tax,
      liability,
      totalIncome: tax.totalIncome,
      taxPayable: liability.totalTaxInterestFee,
      tdsClaimed,
      toPay: liability.amountPayable,
      refund: liability.refund,
      incomeAdded: income.totalUnderReported,
    },
    tdsAtRisk,
    refundHeld,
    replay,
  };
}
