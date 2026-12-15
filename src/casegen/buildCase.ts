import type { Intimation, IntimationRowKey, TaxPayment } from "../domain/caseModel.ts";
import { rupees, toRupees } from "../domain/money.ts";
import { fig, type Figure } from "../domain/refs.ts";
import { interest234A, interest234B, interest234C } from "../engine/interest.ts";
import { lateFee234F } from "../engine/liability.ts";
import { replayIntimation } from "../engine/replayIntimation.ts";
import { reconcileTds } from "../engine/reconcileTds.ts";
import { AY_2026_27 as RULES } from "../engine/rules/ay2026-27.ts";
import { rebate87A, slabTax } from "../engine/tax.ts";
import { roundToNearest } from "../domain/money.ts";
import { assembleCase, type CaseFile } from "../parsers/assembleCase.ts";
import { INTIMATION_ROWS } from "../parsers/intimation.ts";
import type { CaseSpec } from "./caseSpec.ts";

const QUARTER_DATES = ["2025-06-30", "2025-09-30", "2025-12-31", "2026-03-31"];
const QUARTER_BOOKED = ["2025-07-31", "2025-10-31", "2026-01-31", "2026-05-31"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const r = (n: number) => Math.round(n);
/** A draft is filed on the as-of date; a filed return carries its own filing date. */
const filedOnOf = (spec: CaseSpec): string => (spec.draft ? spec.asOf : spec.filedOn!);
const money = (n: number) => n.toFixed(2);
const ddMonYyyy = (iso: string) => `${iso.slice(8, 10)}-${MONTHS[Number(iso.slice(5, 7)) - 1]}-${iso.slice(0, 4)}`;

interface TaxpayerComputation {
  rows: Record<IntimationRowKey, number>;
  standardDeduction: number;
  incomeFromSalary: number;
  tdsByEmployer: number[];
}

function taxpayerComputation(spec: CaseSpec): TaxpayerComputation {
  const gross = spec.employers.reduce((t, e) => t + e.gross, 0);
  const sd = spec.standardDeductionClaimed ?? Math.min(RULES.standardDeduction[spec.regime], gross);
  const salary = Math.max(0, gross - sd);
  const other = spec.otherIncome.interestSavings + spec.otherIncome.interestDeposits + spec.otherIncome.dividends;
  const gti = salary + other;
  const via = Math.min(gti, spec.chapterVIA.section80C + spec.chapterVIA.section80D + spec.chapterVIA.section80TTA);
  const totalIncome = toRupees(roundToNearest(rupees(gti - via), 10));
  const tax = toRupees(slabTax(rupees(totalIncome), RULES.slabs[spec.regime]));
  const rebate = toRupees(rebate87A(rupees(totalIncome), rupees(tax), spec.regime));
  const afterRebate = tax - rebate;
  const cess = r(afterRebate * RULES.cessRate);
  const totalTax = toRupees(roundToNearest(rupees(afterRebate + cess), 10));
  const tdsByEmployer = spec.employers.map((e) => e.tdsClaimed ?? e.quarters.reduce((t, q) => t + q.deducted, 0));
  const tds = tdsByEmployer.reduce((t, x) => t + x, 0);
  const sat = spec.selfAssessmentPaid.reduce((t, p) => t + p.amount, 0);
  let charges = { s234A: 0, s234B: 0, s234C: 0, fee: 0 };
  if (spec.draft && spec.draftIncludesLateCharges) {
    const payments: TaxPayment[] = spec.selfAssessmentPaid.map((p) => ({ kind: "SELF_ASSESSMENT", date: p.date, amount: fig(rupees(p.amount)) }));
    const due = rupees(totalTax) - rupees(tds);
    charges = {
      s234A: toRupees(interest234A(rupees(totalTax), rupees(tds), spec.asOf)),
      s234B: toRupees(interest234B(due, payments, spec.asOf)),
      s234C: toRupees(interest234C(due, payments)),
      fee: toRupees(lateFee234F(rupees(totalIncome), spec.asOf)),
    };
  }
  const totalDue = totalTax + charges.s234A + charges.s234B + charges.s234C + charges.fee;
  const net = totalDue - tds - sat;
  return {
    standardDeduction: sd,
    incomeFromSalary: salary,
    tdsByEmployer,
    rows: {
      salary, otherSources: other, grossTotalIncome: gti, chapterVIA: via, totalIncome,
      taxOnIncome: tax, rebate87A: rebate, taxAfterRebate: afterRebate, cess, totalTax,
      interest234A: charges.s234A, interest234B: charges.s234B, interest234C: charges.s234C, fee234F: charges.fee, totalTaxInterestFee: totalDue,
      tds, tcs: 0, advanceTax: 0, selfAssessmentTax: sat, totalTaxesPaid: tds + sat,
      interest244A: 0, amountPayable: Math.max(0, net), refund: Math.max(0, -net),
    },
  };
}

function itrJson(spec: CaseSpec, t: TaxpayerComputation): string {
  const o = spec.otherIncome;
  const v = spec.chapterVIA;
  const json = {
    ITR: {
      ITR1: {
        Form_ITR1: { FormName: "ITR-1", AssessmentYear: "2026-27", SchemaVer: "Ver1.1" },
        PersonalInfo: { PAN: spec.pan, AssesseeName: { FirstName: spec.firstName, SurNameOrOrgName: spec.lastName }, DOB: spec.dob },
        FilingStatus: { ReturnFileSec: filedOnOf(spec) > RULES.dueDate139_1 ? 12 : 11, ...(spec.draft ? { ReturnStatus: "DRAFT" } : {}), OptOutNewTaxRegime: spec.regime === "OLD" ? "Y" : "N" },
        ITR1_IncomeDeductions: {
          GrossSalary: spec.employers.reduce((s, e) => s + e.gross, 0),
          DeductionUs16ia: t.standardDeduction,
          IncomeFromSal: t.incomeFromSalary,
          OthersInc: { InterestSavings: o.interestSavings, InterestDeposits: o.interestDeposits, Dividend: o.dividends, Other: 0 },
          IncomeOthSrc: t.rows.otherSources,
          GrossTotIncome: t.rows.grossTotalIncome,
          DeductUndChapVIA: { Section80C: v.section80C, Section80D: v.section80D, Section80TTA: v.section80TTA, Other: 0, TotalChapVIADeductions: t.rows.chapterVIA },
          TotalIncome: t.rows.totalIncome,
        },
        ITR1_TaxComputation: {
          TotalTaxPayable: t.rows.taxOnIncome,
          Rebate87A: t.rows.rebate87A,
          TaxPayableOnRebate: t.rows.taxAfterRebate,
          EducationCess: t.rows.cess,
          GrossTaxLiability: t.rows.totalTax,
          NetTaxLiability: t.rows.totalTax,
          IntrstPay: { IntrstPayUs234A: t.rows.interest234A, IntrstPayUs234B: t.rows.interest234B, IntrstPayUs234C: t.rows.interest234C, LateFilingFee234F: t.rows.fee234F },
          TotTaxPlusIntrstPay: t.rows.totalTaxInterestFee,
        },
        TaxPaid: {
          TaxesPaid: { AdvanceTax: 0, TDS: t.rows.tds, TCS: 0, SelfAssessmentTax: t.rows.selfAssessmentTax, TotalTaxesPaid: t.rows.totalTaxesPaid },
          BalTaxPayable: t.rows.amountPayable,
        },
        Refund: { RefundDue: t.rows.refund },
        TaxPayments: { TaxPayment: spec.selfAssessmentPaid.map((p, i) => ({ Kind: "SELF_ASSESSMENT", BSRCode: "0510308", DateDep: p.date, SrlNoOfChaln: 10001 + i, Amt: p.amount })) },
        TDSonSalaries: {
          TDSonSalary: spec.employers.map((e, i) => ({
            EmployerOrDeductorOrCollectDetl: { TAN: e.tan, EmployerOrDeductorOrCollecterName: e.name },
            IncChrgSal: e.gross,
            TotalTDSSal: t.tdsByEmployer[i],
          })),
        },
      },
    },
  };
  return `${JSON.stringify(json, null, 2)}\n`;
}

function form16(spec: CaseSpec, e: CaseSpec["employers"][number]): string {
  const quarterPay = r(e.gross / 4);
  const lines = [
    "FORM 16 - CERTIFICATE UNDER SECTION 203 (SYNTHETIC)",
    `Employer: ${e.name}`,
    `TAN: ${e.tan}`,
    `Employee PAN: ${spec.pan}`,
    `Employee Name: ${spec.firstName} ${spec.lastName}`,
    "Assessment Year: 2026-27",
    "",
    "PART A - Quarter | Receipt No | Amount Paid | Tax Deducted | Tax Deposited",
    ...e.quarters.map((q, i) => `Q${i + 1} | ${e.tan.slice(0, 4)}Q${i + 1}${spec.pan.slice(5, 9)} | ${i === 3 ? e.gross - quarterPay * 3 : quarterPay} | ${q.deducted} | ${q.deducted}`),
    "",
    "PART B",
    `Gross Salary: ${e.gross}`,
    `Standard Deduction 16(ia): ${Math.min(RULES.standardDeduction[spec.regime], e.gross)}`,
    `Regime: ${spec.regime === "NEW" ? "New (s.115BAC)" : "Old"}`,
  ];
  return `${lines.join("\n")}\n`;
}

function form26as(spec: CaseSpec): string {
  const lines = [
    "Form 26AS - Annual Tax Statement (SYNTHETIC)",
    `Permanent Account Number (PAN)^${spec.pan}`,
    "Assessment Year^2026-27",
    `Name of Assessee^${spec.firstName.toUpperCase()} ${spec.lastName.toUpperCase()}`,
    "",
    "PART-I - Details of Tax Deducted at Source",
    "Sr. No.^Name of Deductor^TAN of Deductor^Total Amount Paid / Credited(Rs.)^Total Tax Deducted(Rs.)^Total TDS Deposited(Rs.)",
  ];
  spec.employers.forEach((e, i) => {
    const quarterPay = r(e.gross / 4);
    const rows = e.quarters
      .map((q, qi) => ({ q, qi, amount: q.in26as ?? q.deducted }))
      .filter((x) => x.amount > 0);
    const paid = rows.reduce((t, x) => t + (x.qi === 3 ? e.gross - quarterPay * 3 : quarterPay), 0);
    const deducted = rows.reduce((t, x) => t + x.amount, 0);
    lines.push(`${i + 1}^${e.name.toUpperCase()}^${e.tan}^${money(paid)}^${money(deducted)}^${money(deducted)}`);
    lines.push("^Sr. No.^Section^Transaction Date^Status of Booking^Date of Booking^Remarks^Amount Paid / Credited(Rs.)^Tax Deducted(Rs.)^TDS Deposited(Rs.)");
    rows.forEach((x, n) => {
      const pay = x.qi === 3 ? e.gross - quarterPay * 3 : quarterPay;
      lines.push(`^${n + 1}^192^${ddMonYyyy(QUARTER_DATES[x.qi]!)}^${x.q.status}^${ddMonYyyy(QUARTER_BOOKED[x.qi]!)}^${x.q.remarks}^${money(pay)}^${money(x.amount)}^${money(x.amount)}`);
    });
  });
  return `${lines.join("\n")}\n`;
}

function aisCsv(spec: CaseSpec): string {
  const esc = (s: string) => (/[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = spec.ais.map((a) => [a.infoCode, a.description, a.sourceName, a.sourceId, money(a.amount), a.remarks].map(esc).join(","));
  return `${["info_code,description,source_name,source_id,amount,remarks", ...rows].join("\n")}\n`;
}

function intimationText(spec: CaseSpec, taxpayer: Record<IntimationRowKey, number>, cpc: Partial<Record<IntimationRowKey, Figure>>): string {
  const lines = [
    "INTIMATION UNDER SECTION 143(1) OF THE INCOME-TAX ACT, 1961 (SYNTHETIC)",
    `PAN: ${spec.pan}`,
    `Name: ${spec.firstName} ${spec.lastName}`,
    "Assessment Year: 2026-27",
    `Date of filing: ${filedOnOf(spec)}`,
    `Date of intimation: ${spec.intimationOn}`,
    `Section: ${filedOnOf(spec) > RULES.dueDate139_1 ? "139(4)" : "139(1)"}`,
    ...(spec.demandId ? [`Demand ID: ${spec.demandId}`] : []),
    ...(spec.adjustment245 ? [`Adjusted u/s 245: ${spec.adjustment245.amount} (AY ${spec.adjustment245.ay})`] : []),
    "",
    "Particulars | As provided by taxpayer in return of income | As computed under section 143(1)",
    ...INTIMATION_ROWS.map(([key, label]) => {
      const override = spec.cpcOverrides[key];
      const value = override ?? toRupees(cpc[key]?.value ?? 0);
      return `${label} | ${r(taxpayer[key])} | ${r(value)}`;
    }),
  ];
  return `${lines.join("\n")}\n`;
}

export function buildCaseFiles(spec: CaseSpec): CaseFile[] {
  const t = taxpayerComputation(spec);
  const files: CaseFile[] = [
    { name: "itr.json", text: itrJson(spec, t) },
    { name: "26as.txt", text: form26as(spec) },
    ...spec.employers.map((e) => ({ name: `form16-${e.slug}.txt`, text: form16(spec, e) })),
  ];
  if (spec.ais.length) files.push({ name: "ais.csv", text: aisCsv(spec) });
  if (spec.nudge) files.push({ name: "nudge.txt", text: `${spec.nudge}\n` });
  if (spec.answers) files.push({ name: "answers.json", text: `${JSON.stringify(spec.answers, null, 2)}\n` });

  if (spec.intimationOn) {
    const model = assembleCase(spec.caseId, files, spec.asOf);
    const tdsOverride = spec.cpcOverrides.tds;
    const stub: Intimation = {
      pan: spec.pan,
      ay: "2026-27",
      filedOn: filedOnOf(spec),
      issuedOn: spec.intimationOn,
      section: "139(1)",
      demandId: spec.demandId ?? null,
      rows: tdsOverride === undefined ? {} : { tds: { key: "tds", label: "TDS", taxpayer: fig(0), cpc: fig(rupees(tdsOverride)) } },
      adjustment245: null,
    };
    const replay = replayIntimation({ ...model, intimation: stub }, reconcileTds(model));
    if (!replay) throw new Error(`Cannot build intimation for ${spec.caseId}: ${model.issues.map((i) => i.message).join("; ")}`);
    files.push({ name: "intimation.txt", text: intimationText(spec, t.rows, replay.engineRows) });
  }
  for (const edit of spec.edits) {
    const file = files.find((f) => f.name === edit.file);
    if (!file || !file.text.includes(edit.find)) throw new Error(`Edit for ${edit.file} did not match "${edit.find}"`);
    file.text = file.text.replace(edit.find, edit.replace);
  }
  return files;
}
