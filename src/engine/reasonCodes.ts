export type ReasonCode =
  | "TDS_MATCHED"
  | "TDS_UNDER_CLAIMED"
  | "TDS_OVER_CLAIMED"
  | "TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT"
  | "TDS_UNMATCHED_IN_26AS"
  | "CPC_TDS_CREDIT_SHORT"
  | "DOUBLE_STANDARD_DEDUCTION"
  | "DEDUCTION_NOT_ALLOWED_NEW_REGIME"
  | "DEDUCTION_ABOVE_LIMIT"
  | "ARITHMETIC_CORRECTION"
  | "LATE_FILING_INTEREST_FEE"
  | "CONSEQUENTIAL"
  | "INCOME_NOT_REPORTED"
  | "AIS_DUPLICATE"
  | "AIS_OTHER_PERSON"
  | "AIS_OWNERSHIP_UNCLEAR"
  | "UNEXPLAINED";

export const REASON_TEXT: Record<ReasonCode, string> = {
  TDS_MATCHED: "TDS claimed matches Form 26AS.",
  TDS_UNDER_CLAIMED: "Form 26AS shows more TDS than the return claimed.",
  TDS_OVER_CLAIMED: "The return claimed more TDS than Form 26AS or Form 16 support.",
  TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT: "Form 16 shows the tax was deducted, but the deductor has not deposited or reported it, so it is missing from Form 26AS.",
  TDS_UNMATCHED_IN_26AS: "The deductor reported the TDS with wrong particulars (status U in Form 26AS), so CPC gave no credit.",
  CPC_TDS_CREDIT_SHORT: "Form 26AS supports the TDS claimed, but CPC allowed less credit.",
  DOUBLE_STANDARD_DEDUCTION: "The standard deduction was claimed more than once; it is allowed once per person.",
  DEDUCTION_NOT_ALLOWED_NEW_REGIME: "Chapter VI-A deductions are not allowed under the new tax regime.",
  DEDUCTION_ABOVE_LIMIT: "A deduction was claimed above its statutory limit.",
  ARITHMETIC_CORRECTION: "CPC corrected an arithmetic error in the return.",
  LATE_FILING_INTEREST_FEE: "Interest and fee arise because the return was filed after the due date.",
  CONSEQUENTIAL: "Follows from the differences above.",
  INCOME_NOT_REPORTED: "AIS shows income that the return did not report.",
  AIS_DUPLICATE: "The same AIS information is reported twice.",
  AIS_OTHER_PERSON: "The AIS item belongs to another person.",
  AIS_OWNERSHIP_UNCLEAR: "The AIS item is from a joint account; who funded it decides whose income it is.",
  UNEXPLAINED: "The engine cannot explain this difference.",
};

export const REASON_LABEL: Record<ReasonCode, string> = {
  TDS_MATCHED: "TDS matches",
  TDS_UNDER_CLAIMED: "TDS under-claimed",
  TDS_OVER_CLAIMED: "TDS over-claimed",
  TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT: "Deductor default",
  TDS_UNMATCHED_IN_26AS: "26AS status U",
  CPC_TDS_CREDIT_SHORT: "CPC short credit",
  DOUBLE_STANDARD_DEDUCTION: "Std. deduction twice",
  DEDUCTION_NOT_ALLOWED_NEW_REGIME: "Not allowed in new regime",
  DEDUCTION_ABOVE_LIMIT: "Above limit",
  ARITHMETIC_CORRECTION: "Arithmetic fix",
  LATE_FILING_INTEREST_FEE: "Late filing",
  CONSEQUENTIAL: "Follows from above",
  INCOME_NOT_REPORTED: "Income not reported",
  AIS_DUPLICATE: "AIS duplicate",
  AIS_OTHER_PERSON: "Other person",
  AIS_OWNERSHIP_UNCLEAR: "Ownership unclear",
  UNEXPLAINED: "Unexplained",
};
