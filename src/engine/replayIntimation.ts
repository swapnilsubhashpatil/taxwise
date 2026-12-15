import type { CaseModel, FiledReturn, IntimationRowKey } from "../domain/caseModel.ts";
import { rupees } from "../domain/money.ts";
import { fig, type Figure } from "../domain/refs.ts";
import { computeLiability, type Liability } from "./liability.ts";
import type { ReasonCode } from "./reasonCodes.ts";
import type { TdsReconciliation } from "./reconcileTds.ts";
import { AY_2026_27 as RULES } from "./rules/ay2026-27.ts";
import { computeTax, taxForTotalIncome, type TaxInput, type TaxResult } from "./tax.ts";

export const ROW_TOLERANCE = rupees(10);

export interface Variance {
  row: IntimationRowKey;
  label: string;
  taxpayer: Figure;
  cpc: Figure;
  engine: Figure;
  delta: Figure;
  reasons: ReasonCode[];
}

export interface Replay {
  engineRows: Partial<Record<IntimationRowKey, Figure>>;
  variances: Variance[];
  primaryReasons: ReasonCode[];
  unexplainedRows: IntimationRowKey[];
  tdsCreditUsed: Figure;
  tax: TaxResult;
  liability: Liability;
}

export function taxInputFromReturn(filed: FiledReturn): TaxInput {
  const o = filed.otherSources;
  return {
    regime: filed.regime,
    grossSalaries: filed.employers.map((e) => e.grossSalary),
    otherSources: [o.interestSavings, o.interestDeposits, o.dividends, o.other],
    chapterVIA: filed.chapterVIA,
  };
}

export function detectClaimReasons(filed: FiledReturn): ReasonCode[] {
  const reasons: ReasonCode[] = [];
  const v = filed.chapterVIA;
  const viaTotal = v.section80C.value + v.section80D.value + v.section80TTA.value + v.other.value;
  if (filed.standardDeduction.value > rupees(RULES.standardDeduction[filed.regime])) reasons.push("DOUBLE_STANDARD_DEDUCTION");
  if (filed.regime === "NEW" && viaTotal > 0) reasons.push("DEDUCTION_NOT_ALLOWED_NEW_REGIME");
  if (filed.regime === "OLD") {
    const caps = RULES.chapterVIACaps;
    if (v.section80C.value > rupees(caps.section80C) || v.section80D.value > rupees(caps.section80D) || v.section80TTA.value > rupees(caps.section80TTA)) {
      reasons.push("DEDUCTION_ABOVE_LIMIT");
    }
  }
  return reasons;
}

export function replayIntimation(c: CaseModel, tds: TdsReconciliation): Replay | null {
  const filed = c.filed;
  const intimation = c.intimation;
  if (!filed || !intimation) return null;

  const tax = computeTax(taxInputFromReturn(filed));
  const cpcTds = intimation.rows.tds?.cpc;
  const expected = tds.totalExpectedCredit;
  const cpcShort = cpcTds !== undefined && cpcTds.value < expected.value - ROW_TOLERANCE;
  const tdsCreditUsed = cpcShort ? cpcTds : expected;

  const liability = computeLiability({
    tax,
    tdsCredit: tdsCreditUsed,
    tcsCredit: intimation.rows.tcs?.cpc ?? fig(0),
    payments: filed.payments,
    filedOn: intimation.filedOn,
    determinedOn: intimation.issuedOn,
    taxOnReturnedIncome: taxForTotalIncome(filed.totalIncome.value, filed.regime),
  });

  const engineRows: Partial<Record<IntimationRowKey, Figure>> = {
    salary: tax.incomeFromSalary,
    otherSources: tax.otherSources,
    grossTotalIncome: tax.grossTotalIncome,
    chapterVIA: tax.chapterVIA,
    totalIncome: tax.totalIncome,
    taxOnIncome: tax.taxOnIncome,
    rebate87A: tax.rebate87A,
    taxAfterRebate: tax.taxAfterRebate,
    cess: tax.cess,
    totalTax: tax.totalTax,
    interest234A: liability.interest234A,
    interest234B: liability.interest234B,
    interest234C: liability.interest234C,
    fee234F: liability.fee234F,
    totalTaxInterestFee: liability.totalTaxInterestFee,
    tds: tdsCreditUsed,
    tcs: intimation.rows.tcs?.cpc ?? fig(0),
    advanceTax: liability.advanceTax,
    selfAssessmentTax: liability.selfAssessmentTax,
    totalTaxesPaid: liability.totalTaxesPaid,
    interest244A: liability.interest244A,
    amountPayable: liability.amountPayable,
    refund: liability.refund,
  };

  const claimReasons = detectClaimReasons(filed);
  const tdsReasons = tds.byTan.filter((t) => t.shortfall.value > 0).map((t) => t.reason);
  const lateFiled = intimation.filedOn > RULES.dueDate139_1;
  const primaryReasons: ReasonCode[] = [...new Set([...claimReasons, ...tdsReasons, ...(cpcShort ? ["CPC_TDS_CREDIT_SHORT" as const] : [])])];

  const unexplainedRows: IntimationRowKey[] = [];
  const variances: Variance[] = [];
  for (const row of Object.values(intimation.rows)) {
    const engine = engineRows[row.key] ?? fig(0);
    const engineMatchesCpc = Math.abs(engine.value - row.cpc.value) <= ROW_TOLERANCE;
    if (!engineMatchesCpc) unexplainedRows.push(row.key);
    if (row.taxpayer.value === row.cpc.value && engineMatchesCpc) continue;
    variances.push({
      row: row.key,
      label: row.label,
      taxpayer: row.taxpayer,
      cpc: row.cpc,
      engine,
      delta: fig(row.cpc.value - row.taxpayer.value, ...row.cpc.refs, ...row.taxpayer.refs),
      reasons: engineMatchesCpc ? reasonsForRow(row.key, claimReasons, tdsReasons, cpcShort, lateFiled) : ["UNEXPLAINED"],
    });
  }
  return { engineRows, variances, primaryReasons, unexplainedRows, tdsCreditUsed, tax, liability };
}

export function reasonsForRow(
  row: IntimationRowKey,
  claimReasons: ReasonCode[],
  tdsReasons: ReasonCode[],
  cpcShort: boolean,
  lateFiled: boolean,
): ReasonCode[] {
  const pick = (codes: ReasonCode[]) => claimReasons.filter((r) => codes.includes(r));
  let reasons: ReasonCode[] = [];
  if (row === "salary") reasons = pick(["DOUBLE_STANDARD_DEDUCTION"]);
  if (row === "chapterVIA") reasons = pick(["DEDUCTION_NOT_ALLOWED_NEW_REGIME", "DEDUCTION_ABOVE_LIMIT"]);
  if (row === "grossTotalIncome" || row === "totalIncome") reasons = [...claimReasons];
  if (row === "tds") reasons = cpcShort ? ["CPC_TDS_CREDIT_SHORT"] : [...tdsReasons];
  if ((row === "interest234A" || row === "fee234F") && lateFiled) reasons = ["LATE_FILING_INTEREST_FEE"];
  if (reasons.length) return reasons;
  return claimReasons.length || tdsReasons.length || cpcShort || lateFiled ? ["CONSEQUENTIAL"] : ["ARITHMETIC_CORRECTION"];
}
