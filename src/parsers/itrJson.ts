import type { Employer, FiledReturn, Issue, OtherTds, TaxPayment } from "../domain/caseModel.ts";
import { parseDate } from "../domain/dates.ts";
import { rupees } from "../domain/money.ts";
import { fig, type Figure } from "../domain/refs.ts";
import { type ParseResult, issue } from "./parseResult.ts";

export function parseItrJson(text: string, file = "itr.json"): ParseResult<FiledReturn> {
  let root: unknown;
  try {
    root = JSON.parse(text);
  } catch {
    return { ok: false, issues: [issue("FILE_UNREADABLE", "stop", `${file} is not valid JSON`, [file])] };
  }
  const issues: Issue[] = [];
  const itr1 = at(root, ["ITR", "ITR1"]);
  if (!isObject(itr1)) {
    return { ok: false, issues: [issue("OUT_OF_SCOPE", "stop", `${file} is not an ITR-1 return (ITR.ITR1 missing)`, [file])] };
  }
  const base = ["ITR", "ITR1"];
  const pointer = (path: (string | number)[]) => `${file}#/${[...base, ...path].join("/")}`;
  const amount = (path: (string | number)[], required = true): Figure => {
    const value = at(itr1, path);
    if (typeof value === "number" && Number.isFinite(value)) return fig(rupees(value), pointer(path));
    if (required) issues.push(issue("FIELD_MISSING", "stop", `Missing number at ${pointer(path)}`, [pointer(path)]));
    return fig(0, pointer(path));
  };
  const text_ = (path: (string | number)[]): string => {
    const value = at(itr1, path);
    return typeof value === "string" ? value : "";
  };

  const pan = text_(["PersonalInfo", "PAN"]).toUpperCase();
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) {
    issues.push(issue("FIELD_MISSING", "stop", "PAN missing or malformed in the return", [pointer(["PersonalInfo", "PAN"])]));
  }
  const name = [text_(["PersonalInfo", "AssesseeName", "FirstName"]), text_(["PersonalInfo", "AssesseeName", "SurNameOrOrgName"])]
    .filter(Boolean)
    .join(" ");

  const sectionCode = at(itr1, ["FilingStatus", "ReturnFileSec"]);
  const section = sectionCode === 12 ? "139(4)" : sectionCode === 17 ? "139(5)" : "139(1)";
  const regime = text_(["FilingStatus", "OptOutNewTaxRegime"]) === "Y" ? "OLD" : "NEW";

  const salaries = arrayAt(itr1, ["TDSonSalaries", "TDSonSalary"]);
  const employers: Employer[] = salaries.map((_, i) => ({
    tan: text_(["TDSonSalaries", "TDSonSalary", i, "EmployerOrDeductorOrCollectDetl", "TAN"]).toUpperCase(),
    name: text_(["TDSonSalaries", "TDSonSalary", i, "EmployerOrDeductorOrCollectDetl", "EmployerOrDeductorOrCollecterName"]),
    grossSalary: amount(["TDSonSalaries", "TDSonSalary", i, "IncChrgSal"]),
    tdsClaimed: amount(["TDSonSalaries", "TDSonSalary", i, "TotalTDSSal"]),
  }));

  const others = arrayAt(itr1, ["TDSonOthThanSals", "TDSonOthThanSal"]);
  const otherTds: OtherTds[] = others.map((_, i) => ({
    tan: text_(["TDSonOthThanSals", "TDSonOthThanSal", i, "TANOfDeductor"]).toUpperCase(),
    name: text_(["TDSonOthThanSals", "TDSonOthThanSal", i, "DeductorName"]),
    section: text_(["TDSonOthThanSals", "TDSonOthThanSal", i, "TDSSection"]),
    amountCredited: amount(["TDSonOthThanSals", "TDSonOthThanSal", i, "AmtForTaxDeduct"]),
    tdsClaimed: amount(["TDSonOthThanSals", "TDSonOthThanSal", i, "ClaimOutOfTotTDSOnAmtPaid"]),
  }));

  const payments: TaxPayment[] = arrayAt(itr1, ["TaxPayments", "TaxPayment"]).flatMap((_, i) => {
    const date = parseDate(text_(["TaxPayments", "TaxPayment", i, "DateDep"]));
    if (!date) return [];
    const kind = text_(["TaxPayments", "TaxPayment", i, "Kind"]) === "ADVANCE" ? "ADVANCE" : "SELF_ASSESSMENT";
    return [{ kind, date, amount: amount(["TaxPayments", "TaxPayment", i, "Amt"]) } satisfies TaxPayment];
  });

  const ded = ["ITR1_IncomeDeductions"];
  const via = [...ded, "DeductUndChapVIA"];
  const tax = ["ITR1_TaxComputation"];
  const filed: FiledReturn = {
    stage: text_(["FilingStatus", "ReturnStatus"]).toUpperCase() === "DRAFT" ? "DRAFT" : "FILED",
    pan,
    name,
    ay: text_(["Form_ITR1", "AssessmentYear"]) || "2026-27",
    section,
    regime,
    employers,
    standardDeduction: amount([...ded, "DeductionUs16ia"]),
    incomeFromSalary: amount([...ded, "IncomeFromSal"]),
    otherSources: {
      interestSavings: amount([...ded, "OthersInc", "InterestSavings"], false),
      interestDeposits: amount([...ded, "OthersInc", "InterestDeposits"], false),
      dividends: amount([...ded, "OthersInc", "Dividend"], false),
      other: amount([...ded, "OthersInc", "Other"], false),
    },
    chapterVIA: {
      section80C: amount([...via, "Section80C"], false),
      section80D: amount([...via, "Section80D"], false),
      section80TTA: amount([...via, "Section80TTA"], false),
      other: amount([...via, "Other"], false),
    },
    totalIncome: amount([...ded, "TotalIncome"]),
    taxOnIncome: amount([...tax, "TotalTaxPayable"]),
    rebate87A: amount([...tax, "Rebate87A"]),
    cess: amount([...tax, "EducationCess"]),
    interest: {
      s234A: amount([...tax, "IntrstPay", "IntrstPayUs234A"], false),
      s234B: amount([...tax, "IntrstPay", "IntrstPayUs234B"], false),
      s234C: amount([...tax, "IntrstPay", "IntrstPayUs234C"], false),
      fee234F: amount([...tax, "IntrstPay", "LateFilingFee234F"], false),
    },
    otherTds,
    payments,
    refundClaimed: amount(["Refund", "RefundDue"], false),
    balancePayable: amount(["TaxPaid", "BalTaxPayable"], false),
  };
  if (employers.length === 0) issues.push(issue("FIELD_MISSING", "stop", "No salary/employer rows in the return", [pointer(["TDSonSalaries"])]));
  if (employers.length > 2) issues.push(issue("OUT_OF_SCOPE", "stop", "More than 2 employers is out of scope", [pointer(["TDSonSalaries"])]));
  return issues.some((i) => i.severity === "stop") ? { ok: false, issues } : { ok: true, value: filed, issues };
}

function at(value: unknown, path: (string | number)[]): unknown {
  let current = value;
  for (const key of path) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[key];
  }
  return current;
}

const arrayAt = (value: unknown, path: (string | number)[]): unknown[] => {
  const found = at(value, path);
  return Array.isArray(found) ? found : [];
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
