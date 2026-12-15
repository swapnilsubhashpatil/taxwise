import type { IsoDate } from "../domain/dates.ts";
import { roundToNearest, rupees, type Paise } from "../domain/money.ts";
import { AY_2026_27 as RULES, ITR_U_TIERS } from "./rules/ay2026-27.ts";

export type CorrectionRoute = "REVISED_FREE" | "REVISED_WITH_FEE" | "UPDATED_RETURN" | "CLOSED";

export interface CorrectionOption {
  route: CorrectionRoute;
  from: IsoDate;
  until: IsoDate;
  extraCharge: Paise;
  totalCost: Paise;
  label: string;
}

export interface CorrectionCosts {
  route: CorrectionRoute;
  current: CorrectionOption | null;
  timeline: CorrectionOption[];
}

export function revisionFee(totalIncome: Paise): Paise {
  const fee = RULES.fees.lateRevision234I;
  return rupees(totalIncome <= rupees(fee.lowIncomeLimit) ? fee.low : fee.high);
}

export function correctionCosts(extraTax: Paise, interestAt: (date: IsoDate) => Paise, totalIncome: Paise, asOf: IsoDate): CorrectionCosts {
  const d = RULES.deadlines;
  const baseAt = (from: IsoDate) => extraTax + interestAt(from > asOf ? from : asOf);
  const fee = revisionFee(totalIncome);
  const timeline: CorrectionOption[] = [
    { route: "REVISED_FREE", from: "2026-04-01", until: d.revisedFree, extraCharge: 0, totalCost: baseAt("2026-04-01"), label: "Revised return, no fee" },
    { route: "REVISED_WITH_FEE", from: "2027-01-01", until: d.revisedWithFee, extraCharge: fee, totalCost: baseAt("2027-01-01") + fee, label: "Revised return with s.234-I fee" },
    ...ITR_U_TIERS.map((tier, i): CorrectionOption => {
      const from = addYears(d.updatedReturnFrom, i);
      const base = baseAt(from);
      const extra = roundToNearest(base * tier.rate, 10);
      return {
        route: "UPDATED_RETURN",
        from,
        until: addYears("2028-03-31", i),
        extraCharge: extra,
        totalCost: base + extra,
        label: `Updated return (ITR-U), additional tax ${Math.round(tier.rate * 100)}% u/s 140B`,
      };
    }),
  ];
  const current = timeline.find((o) => asOf >= o.from && asOf <= o.until) ?? null;
  return { route: current?.route ?? "CLOSED", current, timeline };
}

const addYears = (date: IsoDate, years: number): IsoDate => `${Number(date.slice(0, 4)) + years}${date.slice(4)}`;
