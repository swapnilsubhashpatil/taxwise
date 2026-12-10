import type { TaxPayment } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { rupees, type Paise } from "../domain/money.ts";
import { fig, sumFigures, type Figure } from "../domain/refs.ts";
import { interest234A, interest234B, interest234C, interest244A } from "./interest.ts";
import { AY_2026_27 as RULES } from "./rules/ay2026-27.ts";
import type { TaxResult } from "./tax.ts";

export interface LiabilityInput {
  tax: TaxResult;
  tdsCredit: Figure;
  tcsCredit: Figure;
  payments: TaxPayment[];
  filedOn: IsoDate;
  determinedOn: IsoDate;
  taxOnReturnedIncome: Paise;
}

export interface Liability {
  interest234A: Figure;
  interest234B: Figure;
  interest234C: Figure;
  fee234F: Figure;
  totalTaxInterestFee: Figure;
  advanceTax: Figure;
  selfAssessmentTax: Figure;
  totalTaxesPaid: Figure;
  amountPayable: Figure;
  refund: Figure;
  interest244A: Figure;
}

const paid = (payments: TaxPayment[], kind: TaxPayment["kind"]): Figure =>
  sumFigures(payments.filter((p) => p.kind === kind).map((p) => p.amount));

export function lateFee234F(totalIncome: Paise, filedOn: IsoDate): Paise {
  if (filedOn <= RULES.dueDate139_1) return 0;
  const fee = RULES.fees.lateFiling234F;
  return rupees(totalIncome <= rupees(fee.lowIncomeLimit) ? fee.low : fee.high);
}

export function computeLiability(input: LiabilityInput): Liability {
  const { tax, tdsCredit, tcsCredit, payments } = input;
  const totalTax = tax.totalTax.value;
  const advanceTax = paid(payments, "ADVANCE");
  const selfAssessmentTax = paid(payments, "SELF_ASSESSMENT");
  const credits = tdsCredit.value + tcsCredit.value;

  const s234A = interest234A(totalTax, credits + advanceTax.value, input.filedOn);
  const s234B = interest234B(totalTax - credits, payments, input.determinedOn);
  const s234C = interest234C(input.taxOnReturnedIncome - credits, payments);
  const fee = lateFee234F(tax.totalIncome.value, input.filedOn);

  const interestRef = "engine#interest";
  const totalTaxInterestFee = fig(totalTax + s234A + s234B + s234C + fee, ...tax.totalTax.refs, interestRef);
  const totalTaxesPaid = sumFigures([tdsCredit, tcsCredit, advanceTax, selfAssessmentTax]);
  const net = totalTaxInterestFee.value - totalTaxesPaid.value;
  const refundValue = net < 0 ? -net : 0;
  const refs = [...totalTaxInterestFee.refs, ...totalTaxesPaid.refs];

  return {
    interest234A: fig(s234A, "engine#interest234A"),
    interest234B: fig(s234B, "engine#interest234B"),
    interest234C: fig(s234C, "engine#interest234C"),
    fee234F: fig(fee, "engine#fee234F"),
    totalTaxInterestFee,
    advanceTax,
    selfAssessmentTax,
    totalTaxesPaid,
    amountPayable: fig(net > 0 ? net : 0, ...refs),
    refund: fig(refundValue, ...refs),
    interest244A: fig(interest244A(refundValue, totalTax, input.filedOn, input.determinedOn), "engine#interest244A"),
  };
}
