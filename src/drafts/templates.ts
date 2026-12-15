import type { CaseModel } from "../domain/caseModel.ts";
import { formatInr } from "../domain/money.ts";
import type { ActionStep, Analysis } from "../engine/decide.ts";
import { REASON_TEXT } from "../engine/reasonCodes.ts";
import { maskPan } from "../parsers/assembleCase.ts";

export interface Draft {
  stepId: string;
  tool: ActionStep["tool"];
  title: string;
  to: string;
  body: string;
  refs: string[];
}

const inr = (v: string | number | undefined) => formatInr(Number(v ?? 0));

export function draftForStep(model: CaseModel, analysis: Analysis, step: ActionStep): Draft {
  const filed = model.filed!;
  const pan = maskPan(filed.pan);
  const a = step.args;
  const base = { stepId: step.id, tool: step.tool, refs: step.refs };

  switch (step.tool) {
    case "send_employer_email": {
      const tan = analysis.tds.byTan.find((t) => t.tan === a.tan);
      const receipts = model.form16.find((f) => f.tan === a.tan)?.quarters.filter((q) => String(a.quarters).includes(`Q${q.quarter}`)) ?? [];
      return {
        ...base,
        title: `TDS correction request for ${a.quarters}, AY 2026-27`,
        to: `HR / Payroll, ${a.deductor} (TAN ${a.tan})`,
        body: [
          `Dear Payroll team,`,
          ``,
          `My Form 16 Part A from ${a.deductor} shows tax of ${inr(a.amount)} deducted from my salary for ${a.quarters} of FY 2025-26 (receipt ${receipts.map((q) => q.receipt).join(", ") || "as per Form 16"}).`,
          filed.stage === "DRAFT"
            ? `This credit is missing from my Form 26AS, so I will not get credit for it when I file my return, and a demand will follow.`
            : `This credit is missing from my Form 26AS, so CPC has raised a demand on me under s.143(1).`,
          ``,
          `Please deposit the tax if it is pending and file a correction statement (Form 24Q) for ${a.quarters} under TAN ${a.tan} against PAN ${pan}, then share the revised Form 16.`,
          `Form 26AS currently shows ${inr(tan?.creditable26as.value)} against the ${inr(tan?.claimed.value)} deducted.`,
          ``,
          `Regards,`,
          filed.name,
        ].join("\n"),
      };
    }
    case "respond_outstanding_demand": {
      const disagree = a.choice === "DISAGREE";
      return {
        ...base,
        title: `Response to outstanding demand ${a.demandId}: ${disagree ? "Disagree with the demand (in part or full)" : "Demand is correct"}`,
        to: "e-Filing portal > Pending Actions > Response to Outstanding Demand (mock)",
        body: disagree
          ? [
              `Disputed amount: ${inr(a.disputedAmount)}. Undisputed amount: ${inr(a.agreedAmount)}.`,
              `Reason: ${analysis.plan.reasons.filter((r) => r.startsWith("TDS") || r.startsWith("CPC")).map((r) => REASON_TEXT[r]).join(" ")}`,
              `Tax was deducted at source from my income, as shown in Form 16 Part A. Under s.205 I cannot be called upon to pay tax to the extent it was deducted; CBDT letter F.No. 275/29/2014-IT(B) dated 01.06.2015 bars coercive recovery of such demands.`,
              `I have asked the deductor to file a TDS correction statement and will request rectification under s.154 once Form 26AS reflects the credit.`,
            ].join("\n")
          : [`I agree that the demand of ${inr(a.agreedAmount)} is correct.`, `Reason: ${analysis.plan.reasons.map((r) => REASON_TEXT[r]).join(" ")}`, `Payment will be made by challan under minor head 400.`].join("\n"),
      };
    }
    case "file_rectification":
      return {
        ...base,
        title: `Rectification request u/s 154, AY ${a.ay}: Tax Credit Mismatch Correction`,
        to: "e-Filing portal > Services > Rectification (mock)",
        body: `Request type: Tax Credit Mismatch Correction. TDS of ${inr(a.tdsAmount)} is now reflected in Form 26AS but was not allowed in the intimation u/s 143(1). Please allow the credit and recompute the demand.`,
      };
    case "submit_ais_feedback":
      return {
        ...base,
        title: `AIS feedback on ${a.itemRef} (${a.infoCode})`,
        to: "AIS > Compliance portal > Optional feedback (mock)",
        body:
          a.option === "DUPLICATE"
            ? `Feedback: Information is duplicate. The same ${a.infoCode} information of ${inr(a.amount)} from this source is already reported in another AIS row.`
            : `Feedback: Income relates to other PAN. The ${a.infoCode} information of ${inr(a.amount)} is not my income.`,
      };
    case "pay_challan":
      return {
        ...base,
        title: `Challan ITNS 280 (mock): minor head ${a.minorHead}, AY ${a.ay}`,
        to: "e-Pay Tax (mock)",
        body: `Pay ${inr(a.amount)} as ${a.minorHead === "400" ? "tax on regular assessment (demand)" : "self-assessment tax"} for AY ${a.ay}.`,
      };
    case "file_return":
      if (analysis.plan.preFiling) {
        const pre = analysis.plan.preFiling;
        return {
          ...base,
          title: `${a.section === "139(4)" ? "Belated return u/s 139(4)" : "Return of income u/s 139(1)"}, AY ${a.ay}`,
          to: "e-Filing portal > File Income Tax Return (mock)",
          body: [
            ...(pre.fixes.length ? ["Corrections to the draft:", ...pre.fixes.map((f) => `- ${f.what}: ${inr(f.drafted.value)} becomes ${inr(f.corrected.value)}. ${REASON_TEXT[f.code]}`), ""] : ["The draft is filed without change.", ""]),
            `Total income ${inr(a.totalIncome)}. Tax, interest and fee ${inr(a.taxPayable)}. TDS claimed ${inr(a.tdsClaimed)}.`,
            Number(a.refund) > 0 ? `Refund claimed ${inr(a.refund)}.` : pre.corrected.toPay.value > 0 ? `Balance of ${inr(pre.corrected.toPay.value)} paid by challan before filing.` : "Nothing more to pay.",
          ].join("\n"),
        };
      }
      return {
        ...base,
        title: `${a.section === "139(8A)" ? "Updated return u/s 139(8A)" : "Revised return u/s 139(5)"}, AY ${a.ay}`,
        to: "e-Filing portal > File Income Tax Return (mock)",
        body: [
          `Add income from other sources of ${inr(a.additionalIncome)} reported in AIS.`,
          `Additional tax ${inr(a.extraTax)}, interest ${inr(a.extraInterest)}${Number(a.extraCharge) ? `, plus ${a.section === "139(8A)" ? "additional tax u/s 140B" : "fee u/s 234-I"} of ${inr(a.extraCharge)}` : ""}, paid by challan before filing.`,
        ].join("\n"),
      };
  }
}
