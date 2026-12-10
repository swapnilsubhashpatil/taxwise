import { addDays, monthsOrPart, type IsoDate } from "../domain/dates.ts";
import { roundDown, roundToNearest, rupees, type Paise } from "../domain/money.ts";
import type { TaxPayment } from "../domain/caseModel.ts";
import { AY_2026_27 as RULES } from "./rules/ay2026-27.ts";

const I = RULES.interest;

export function simpleInterest(principal: Paise, months: number, rate: number): Paise {
  if (principal <= 0 || months <= 0) return 0;
  const base = roundDown(principal, I.principalRoundDownTo);
  return roundToNearest(base * rate * months, I.interestRoundTo);
}

export function interest234A(taxDue: Paise, prepaid: Paise, filedOn: IsoDate): Paise {
  const due = RULES.dueDate139_1;
  if (filedOn <= due) return 0;
  return simpleInterest(taxDue - prepaid, monthsOrPart(addDays(due, 1), filedOn), I.monthlyRate);
}

export function interest234B(assessedTax: Paise, payments: TaxPayment[], determinedOn: IsoDate): Paise {
  if (assessedTax < rupees(I.advanceTaxThreshold)) return 0;
  const advance = payments.filter((p) => p.kind === "ADVANCE").reduce((t, p) => t + p.amount.value, 0);
  if (advance >= assessedTax * I.advanceTaxShortfallShare) return 0;

  let principal = assessedTax - advance;
  let from: IsoDate = RULES.ayStart;
  let total = 0;
  const selfAssessed = payments
    .filter((p) => p.kind === "SELF_ASSESSMENT" && p.date >= RULES.ayStart && p.date <= determinedOn)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const payment of selfAssessed) {
    total += simpleInterest(principal, monthsOrPart(from, payment.date), I.monthlyRate);
    principal -= payment.amount.value;
    from = nextMonthStart(payment.date);
  }
  total += simpleInterest(principal, monthsOrPart(from, determinedOn), I.monthlyRate);
  return total;
}

function nextMonthStart(date: IsoDate): IsoDate {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}

export function interest234C(taxOnReturnedIncome: Paise, payments: TaxPayment[]): Paise {
  if (taxOnReturnedIncome < rupees(I.advanceTaxThreshold)) return 0;
  let total = 0;
  for (const inst of RULES.advanceTaxInstalments) {
    const paid = payments
      .filter((p) => p.kind === "ADVANCE" && p.date <= inst.by)
      .reduce((t, p) => t + p.amount.value, 0);
    if (inst.safeHarbour !== null && paid >= taxOnReturnedIncome * inst.safeHarbour) continue;
    const shortfall = Math.round(taxOnReturnedIncome * inst.share) - paid;
    total += simpleInterest(shortfall, inst.months, I.monthlyRate);
  }
  return total;
}

export function interest244A(refund: Paise, taxDetermined: Paise, filedOn: IsoDate, grantedOn: IsoDate): Paise {
  if (refund <= 0 || refund < taxDetermined * I.refundMinShareOfTax) return 0;
  const from = filedOn <= RULES.dueDate139_1 ? RULES.ayStart : filedOn;
  return simpleInterest(refund, monthsOrPart(from, grantedOn), I.refundMonthlyRate);
}

export function interest220(demand: Paise, noticeOn: IsoDate, paidOrAsOf: IsoDate): Paise {
  const start = addDays(noticeOn, RULES.deadlines.demandResponseDays + 1);
  return simpleInterest(demand, monthsOrPart(start, paidOrAsOf), I.monthlyRate);
}
