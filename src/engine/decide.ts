import type { CaseModel } from "../domain/caseModel.ts";
import { addDays, type IsoDate } from "../domain/dates.ts";
import { formatInr, type Paise } from "../domain/money.ts";
import { fig, sumFigures, type Figure, type Ref } from "../domain/refs.ts";
import { interest220, interest234B, interest234C } from "./interest.ts";
import { correctionCosts, type CorrectionCosts } from "./itrU.ts";
import { computeLiability } from "./liability.ts";
import { REASON_TEXT, type ReasonCode } from "./reasonCodes.ts";
import { reconcileIncome, type IncomeReconciliation } from "./reconcileIncome.ts";
import { reconcileTds, type TdsReconciliation } from "./reconcileTds.ts";
import { replayIntimation, taxInputFromReturn, type Replay } from "./replayIntimation.ts";
import { AY_2026_27 as RULES } from "./rules/ay2026-27.ts";
import { computeTax, taxForTotalIncome } from "./tax.ts";

export type DecisionRow = "D0" | "D1" | "D2" | "D3" | "D4" | "D5" | "D6" | "D6b" | "D7" | "D8" | "D9" | "D10" | "D11";

export type Verdict = "STOP" | "ASK_USER" | "NO_ACTION" | "PAY_DEMAND" | "DISPUTE_DEMAND" | "CORRECT_RETURN" | "AIS_FEEDBACK";

export type ActionTool =
  | "send_employer_email"
  | "respond_outstanding_demand"
  | "pay_challan"
  | "file_rectification"
  | "submit_ais_feedback"
  | "file_return";

export interface ActionStep {
  id: string;
  order: number;
  tool: ActionTool;
  args: Record<string, string | number>;
  why: string;
  decisionRow: DecisionRow;
  deadline: IsoDate | null;
  blockedUntil: string | null;
  irreversible: boolean;
  refs: Ref[];
}

export interface Plan {
  caseId: string;
  asOf: IsoDate;
  verdict: Verdict;
  headline: string;
  decisionRows: DecisionRow[];
  reasons: ReasonCode[];
  steps: ActionStep[];
  notes: string[];
  questions: { key: string; text: string }[];
  stopReasons: string[];
  money: { demand: Figure; disputed: Figure; agreed: Figure; refund: Figure; interest220ToDate: Figure };
  correction: CorrectionCosts | null;
}

export interface Analysis {
  tds: TdsReconciliation;
  income: IncomeReconciliation;
  replay: Replay | null;
  plan: Plan;
}

const DISPUTE_REASONS: ReasonCode[] = ["TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT", "TDS_UNMATCHED_IN_26AS", "CPC_TDS_CREDIT_SHORT"];

export function analyseCase(c: CaseModel): Analysis {
  const tds = reconcileTds(c);
  const income = reconcileIncome(c);
  const replay = c.issues.some((i) => i.severity === "stop") ? null : replayIntimation(c, tds);
  return { tds, income, replay, plan: decide(c, tds, income, replay) };
}

function decide(c: CaseModel, tds: TdsReconciliation, income: IncomeReconciliation, replay: Replay | null): Plan {
  const zero = fig(0);
  const plan: Plan = {
    caseId: c.caseId,
    asOf: c.asOf,
    verdict: "NO_ACTION",
    headline: "",
    decisionRows: [],
    reasons: [],
    steps: [],
    notes: [],
    questions: [],
    stopReasons: [],
    money: { demand: zero, disputed: zero, agreed: zero, refund: zero, interest220ToDate: zero },
    correction: null,
  };
  const addStep = (step: Omit<ActionStep, "id" | "order">) => {
    plan.steps.push({ ...step, id: `S${plan.steps.length + 1}`, order: plan.steps.length + 1 });
  };
  const addRow = (row: DecisionRow) => {
    if (!plan.decisionRows.includes(row)) plan.decisionRows.push(row);
  };

  const stops = c.issues.filter((i) => i.severity === "stop").map((i) => `${i.code}: ${i.message}`);
  if (replay?.unexplainedRows.length) stops.push(`UNEXPLAINED: the intimation differs from the engine on ${replay.unexplainedRows.join(", ")}`);
  if (replay?.tax.outOfScope) stops.push("OUT_OF_SCOPE: total income above ₹50 lakh (surcharge) needs a CA");
  if (stops.length) return finish(plan, "STOP", ["D0"], stops);

  const unclear = income.findings.filter((f) => f.reason === "AIS_OWNERSHIP_UNCLEAR");
  if (unclear.length) {
    plan.questions = unclear.map((f) => ({ key: `ais:row${f.item.index}`, text: f.question! }));
    plan.reasons.push("AIS_OWNERSHIP_UNCLEAR");
    return finish(plan, "ASK_USER", ["D9"], []);
  }

  const filed = c.filed!;
  const intimation = c.intimation;
  let verdict: Verdict = "NO_ACTION";

  if (replay && intimation) {
    plan.reasons.push(...replay.primaryReasons);
    const demand = intimation.rows.amountPayable?.cpc ?? zero;
    const refund = intimation.rows.refund?.cpc ?? zero;
    plan.money.demand = demand;
    plan.money.refund = refund;
    const responseBy = addDays(intimation.issuedOn, RULES.deadlines.demandResponseDays);
    const rectifyBy = `${Number(fyEnd(intimation.issuedOn).slice(0, 4)) + RULES.deadlines.rectificationYears}-03-31`;

    const disputedTans = tds.byTan.filter((t) => t.shortfall.value > 0 && DISPUTE_REASONS.includes(t.reason));
    const cpcShort = replay.primaryReasons.includes("CPC_TDS_CREDIT_SHORT");
    const extraCredit = sumFigures([
      ...disputedTans.map((t) => t.shortfall),
      ...(cpcShort ? [fig(tds.totalExpectedCredit.value - replay.tdsCreditUsed.value, ...tds.totalExpectedCredit.refs)] : []),
    ]);

    if (demand.value > 0 && extraCredit.value > 0) {
      const ifCredited = computeLiability({
        tax: replay.tax,
        tdsCredit: fig(replay.tdsCreditUsed.value + extraCredit.value),
        tcsCredit: intimation.rows.tcs?.cpc ?? zero,
        payments: filed.payments,
        filedOn: intimation.filedOn,
        determinedOn: intimation.issuedOn,
        taxOnReturnedIncome: taxForTotalIncome(filed.totalIncome.value, filed.regime),
      });
      const agreed = Math.min(demand.value, ifCredited.amountPayable.value);
      plan.money.agreed = fig(agreed, ...demand.refs, "engine#demandIfTdsCredited");
      plan.money.disputed = fig(demand.value - agreed, ...demand.refs, ...extraCredit.refs);
      verdict = "DISPUTE_DEMAND";

      for (const t of disputedTans) {
        addRow("D3");
        addStep({
          tool: "send_employer_email",
          args: { tan: t.tan, deductor: t.name, quarters: t.missingQuarters.map((q) => `Q${q}`).join(","), amount: t.shortfall.value },
          why: `${REASON_TEXT[t.reason]} Ask ${t.name} to file a TDS correction statement so the credit of ${formatInr(t.shortfall.value)} appears in Form 26AS.`,
          decisionRow: "D3",
          deadline: responseBy,
          blockedUntil: null,
          irreversible: false,
          refs: [...t.claimed.refs, ...t.creditable26as.refs, ...(t.form16Deducted?.refs ?? [])],
        });
      }
      if (cpcShort) addRow("D2");
      addStep({
        tool: "respond_outstanding_demand",
        args: { demandId: intimation.demandId ?? "", choice: "DISAGREE", disputedAmount: plan.money.disputed.value, agreedAmount: agreed },
        why: cpcShort
          ? "Form 26AS supports the TDS claimed, so the demand from short TDS credit is wrong. Disagree and seek rectification."
          : "Tax was deducted from your income (s.205); a demand from the deductor's default cannot be enforced against you (CBDT F.No. 275/29/2014-IT(B), 01.06.2015). Disagree for the disputed part.",
        decisionRow: cpcShort ? "D2" : "D3",
        deadline: responseBy,
        blockedUntil: null,
        irreversible: false,
        refs: [...demand.refs, ...extraCredit.refs],
      });
      if (agreed > 0) {
        addRow("D4");
        addStep(payStep(agreed, "Pay the part of the demand that does not come from the TDS mismatch.", responseBy, demand.refs));
      }
      addStep({
        tool: "file_rectification",
        args: { ay: RULES.ay, type: "TAX_CREDIT_MISMATCH", tdsAmount: extraCredit.value },
        why: "Request a rectification so CPC gives the TDS credit and cancels the disputed demand.",
        decisionRow: cpcShort ? "D2" : "D3",
        deadline: rectifyBy,
        blockedUntil: disputedTans.length ? "Form 26AS shows the corrected TDS from the deductor" : null,
        irreversible: true,
        refs: extraCredit.refs,
      });
    } else if (demand.value > 0) {
      const row: DecisionRow = replay.primaryReasons.some((r) => r === "TDS_OVER_CLAIMED") ? "D4" : "D5";
      addRow(row);
      verdict = "PAY_DEMAND";
      plan.money.agreed = demand;
      const reasonText = replay.primaryReasons.map((r) => REASON_TEXT[r]).join(" ");
      addStep({
        tool: "respond_outstanding_demand",
        args: { demandId: intimation.demandId ?? "", choice: "CORRECT", disputedAmount: 0, agreedAmount: demand.value },
        why: `The demand is correct. ${reasonText || "CPC's computation matches the law."} Accepting it cannot be undone.`,
        decisionRow: row,
        deadline: responseBy,
        blockedUntil: null,
        irreversible: true,
        refs: demand.refs,
      });
      addStep(payStep(demand.value, "Pay the demand to stop interest under s.220(2).", responseBy, demand.refs, row));
    } else {
      addRow("D1");
      if (replay.variances.length) plan.notes.push("CPC changed some figures, but there is no demand to answer.");
    }

    if (responseBy < c.asOf) plan.notes.push(`The 30-day response window ended on ${responseBy}. Respond now.`);
    if (plan.money.agreed.value > 0) {
      if (responseBy < c.asOf) plan.notes.push("Interest u/s 220(2) runs on the unpaid agreed demand until it is paid.");
      plan.money.interest220ToDate = fig(interest220(plan.money.agreed.value, intimation.issuedOn, c.asOf), "engine#interest220");
    }
    if (intimation.adjustment245) {
      addRow("D11");
      plan.notes.push(
        `Refund was reduced by ${formatInr(intimation.adjustment245.amount.value)} under s.245 against an outstanding demand for AY ${intimation.adjustment245.ay}. Check that demand separately; do not count it twice.`,
      );
    }
    if (refund.value > 0 && (intimation.rows.interest244A?.cpc.value ?? 0) === 0 && replay.liability.interest244A.value === 0) {
      plan.notes.push("No interest u/s 244A is due: the refund is below 10% of the tax determined.");
    }
  }

  for (const f of income.findings) {
    if (!f.feedbackOption) continue;
    addRow("D8");
    if (verdict === "NO_ACTION") verdict = "AIS_FEEDBACK";
    addStep({
      tool: "submit_ais_feedback",
      args: { itemRef: f.item.ref, infoCode: f.item.infoCode, option: f.feedbackOption, amount: f.item.amount.value },
      why: REASON_TEXT[f.reason],
      decisionRow: "D8",
      deadline: null,
      blockedUntil: null,
      irreversible: false,
      refs: [f.item.ref],
    });
  }

  if (income.totalUnderReported.value > 0) {
    const input = taxInputFromReturn(filed);
    const base = computeTax(input);
    const corrected = computeTax({ ...input, otherSources: [...input.otherSources, income.totalUnderReported] });
    const extraTax = Math.max(0, corrected.totalTax.value - base.totalTax.value);
    const credits = replay?.tdsCreditUsed.value ?? tds.totalExpectedCredit.value;
    const interestOnAt = (totalTax: number, date: string) =>
      interest234B(totalTax - credits, filed.payments, date) + interest234C(totalTax - credits, filed.payments);
    const interestAt = (date: string) => Math.max(0, interestOnAt(corrected.totalTax.value, date) - interestOnAt(base.totalTax.value, date));
    const extraInterest = interestAt(c.asOf);
    const costs = correctionCosts(extraTax, interestAt, corrected.totalIncome.value, c.asOf);
    plan.correction = costs;
    plan.reasons.push("INCOME_NOT_REPORTED");
    if (extraTax > 0 && costs.current) {
      const row: DecisionRow = costs.route === "REVISED_FREE" ? "D6" : costs.route === "REVISED_WITH_FEE" ? "D6b" : "D7";
      addRow(row);
      verdict = verdict === "NO_ACTION" || verdict === "AIS_FEEDBACK" ? "CORRECT_RETURN" : verdict;
      const section = costs.route === "UPDATED_RETURN" ? "139(8A)" : "139(5)";
      addStep(payStep(costs.current.totalCost, `Pay the extra tax${costs.current.extraCharge ? " and charge" : ""} before filing the corrected return.`, costs.current.until, income.totalUnderReported.refs, row, "SELF_ASSESSMENT"));
      addStep({
        tool: "file_return",
        args: { ay: RULES.ay, section, additionalIncome: income.totalUnderReported.value, extraTax, extraInterest, extraCharge: costs.current.extraCharge },
        why: `${REASON_TEXT.INCOME_NOT_REPORTED} ${costs.current.label} is the cheapest correction available on ${c.asOf}. File it after the challan is paid.`,
        decisionRow: row,
        deadline: costs.current.until,
        blockedUntil: null,
        irreversible: true,
        refs: income.totalUnderReported.refs,
      });
    } else if (extraTax > 0) {
      addRow("D10");
      plan.notes.push("The correction window for this year has closed; a CA must advise.");
    } else {
      plan.notes.push("AIS shows unreported income, but it adds no tax. Report it in the next return; no correction is needed now.");
    }
  }

  plan.reasons = [...new Set(plan.reasons)];
  return finish(plan, verdict, plan.decisionRows.length ? plan.decisionRows : ["D1"], []);
}

function payStep(amount: Paise, why: string, deadline: IsoDate, refs: Ref[], row: DecisionRow = "D4", kind: "DEMAND" | "SELF_ASSESSMENT" = "DEMAND"): Omit<ActionStep, "id" | "order"> {
  return {
    tool: "pay_challan",
    args: { ay: RULES.ay, minorHead: kind === "DEMAND" ? "400" : "300", amount },
    why,
    decisionRow: row,
    deadline,
    blockedUntil: null,
    irreversible: true,
    refs,
  };
}

const fyEnd = (date: IsoDate): IsoDate => {
  const year = Number(date.slice(0, 4));
  return Number(date.slice(5, 7)) >= 4 ? `${year + 1}-03-31` : `${year}-03-31`;
};

function finish(plan: Plan, verdict: Verdict, rows: DecisionRow[], stops: string[]): Plan {
  plan.verdict = verdict;
  plan.decisionRows = rows;
  plan.stopReasons = stops;
  plan.headline = headline(plan);
  return plan;
}

function headline(plan: Plan): string {
  const m = plan.money;
  switch (plan.verdict) {
    case "STOP":
      return "Stop: this case needs a person to check it before any action.";
    case "ASK_USER":
      return "One question first: the answer decides whose income an AIS item is.";
    case "DISPUTE_DEMAND":
      return `Don't pay ${formatInr(m.disputed.value)} of the ${formatInr(m.demand.value)} demand: it comes from TDS credit that should be yours.`;
    case "PAY_DEMAND":
      return `The ${formatInr(m.demand.value)} demand is correct. Accept and pay it.`;
    case "CORRECT_RETURN":
      return `Correct the return: AIS shows income that was not reported.`;
    case "AIS_FEEDBACK":
      return "Your return is right; the AIS needs a correction.";
    default:
      return m.refund.value > 0 ? `No action needed. The refund of ${formatInr(m.refund.value)} matches the law.` : "No action needed. The intimation matches the law.";
  }
}

export const MONEY_ARG_KEYS = new Set(["amount", "disputedAmount", "agreedAmount", "tdsAmount", "additionalIncome", "extraTax", "extraInterest", "extraCharge"]);

export function argsInRupees(args: Record<string, string | number>): Record<string, string | number> {
  return Object.fromEntries(Object.entries(args).map(([k, v]) => [k, MONEY_ARG_KEYS.has(k) && typeof v === "number" ? v / 100 : v]));
}

export function argsInPaise(args: Record<string, unknown>): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(args).map(([k, v]) => [k, MONEY_ARG_KEYS.has(k) && typeof v === "number" ? Math.round(v * 100) : typeof v === "number" ? v : String(v ?? "")]),
  );
}
