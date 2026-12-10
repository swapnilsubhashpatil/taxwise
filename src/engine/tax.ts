import type { Regime } from "../domain/caseModel.ts";
import { roundToNearest, rupees, type Paise } from "../domain/money.ts";
import { fig, sumFigures, type Figure, type Ref } from "../domain/refs.ts";
import { AY_2026_27 as RULES, type Slab } from "./rules/ay2026-27.ts";

export interface TaxInput {
  regime: Regime;
  grossSalaries: Figure[];
  otherSources: Figure[];
  chapterVIA: { section80C: Figure; section80D: Figure; section80TTA: Figure; other: Figure };
}

export interface TaxResult {
  standardDeduction: Figure;
  incomeFromSalary: Figure;
  otherSources: Figure;
  grossTotalIncome: Figure;
  chapterVIA: Figure;
  totalIncome: Figure;
  taxOnIncome: Figure;
  rebate87A: Figure;
  taxAfterRebate: Figure;
  cess: Figure;
  totalTax: Figure;
  outOfScope: boolean;
}

const engineRef = (name: string): Ref => `engine#${name}`;

export function slabTax(income: Paise, slabs: readonly Slab[]): Paise {
  let tax = 0;
  let lower = 0;
  for (const slab of slabs) {
    const upper = slab.upTo === null ? Infinity : rupees(slab.upTo);
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * slab.rate;
    lower = upper;
  }
  return Math.round(tax);
}

export function rebate87A(totalIncome: Paise, tax: Paise, regime: Regime): Paise {
  const rule = RULES.rebate87A[regime];
  const limit = rupees(rule.incomeLimit);
  if (totalIncome <= limit) return Math.min(tax, rupees(rule.maxRebate));
  if (!rule.marginalRelief) return 0;
  return Math.max(0, tax - (totalIncome - limit));
}

export function allowedChapterVIA(input: TaxInput): Figure {
  if (input.regime === "NEW") return fig(0, engineRef("chapterVIA.newRegimeNil"));
  const caps = RULES.chapterVIACaps;
  const c = input.chapterVIA;
  const capped = [
    fig(Math.min(c.section80C.value, rupees(caps.section80C)), ...c.section80C.refs),
    fig(Math.min(c.section80D.value, rupees(caps.section80D)), ...c.section80D.refs),
    fig(Math.min(c.section80TTA.value, rupees(caps.section80TTA)), ...c.section80TTA.refs),
    c.other,
  ];
  return sumFigures(capped);
}

export function computeTax(input: TaxInput): TaxResult {
  const gross = sumFigures(input.grossSalaries);
  const stdCap = rupees(RULES.standardDeduction[input.regime]);
  const standardDeduction = fig(Math.min(stdCap, gross.value), engineRef("standardDeduction.oncePerPerson"));
  const incomeFromSalary = fig(Math.max(0, gross.value - standardDeduction.value), ...gross.refs, ...standardDeduction.refs);
  const otherSources = sumFigures(input.otherSources);
  const grossTotalIncome = sumFigures([incomeFromSalary, otherSources]);
  const chapterVIA = allowedChapterVIA(input);
  const cappedVIA = Math.min(chapterVIA.value, grossTotalIncome.value);

  const totalIncomeValue = roundToNearest(Math.max(0, grossTotalIncome.value - cappedVIA), 10);
  const totalIncome = fig(totalIncomeValue, ...grossTotalIncome.refs, ...chapterVIA.refs);

  const tax = slabTax(totalIncomeValue, RULES.slabs[input.regime]);
  const taxOnIncome = fig(tax, engineRef(`slabs.${input.regime}`), ...totalIncome.refs);
  const rebate = rebate87A(totalIncomeValue, tax, input.regime);
  const rebateFig = fig(rebate, engineRef(`rebate87A.${input.regime}`));
  const taxAfterRebate = fig(tax - rebate, ...taxOnIncome.refs, ...rebateFig.refs);
  const cess = fig(Math.round(taxAfterRebate.value * RULES.cessRate), engineRef("cess4pct"));
  const totalTax = fig(roundToNearest(taxAfterRebate.value + cess.value, 10), ...taxAfterRebate.refs, ...cess.refs);

  return {
    standardDeduction,
    incomeFromSalary,
    otherSources,
    grossTotalIncome,
    chapterVIA: fig(cappedVIA, ...chapterVIA.refs),
    totalIncome,
    taxOnIncome,
    rebate87A: rebateFig,
    taxAfterRebate,
    cess,
    totalTax,
    outOfScope: totalIncomeValue > rupees(RULES.scopeIncomeLimit),
  };
}

export function taxForTotalIncome(totalIncome: Paise, regime: Regime): Paise {
  const income = roundToNearest(totalIncome, 10);
  const tax = slabTax(income, RULES.slabs[regime]);
  const afterRebate = tax - rebate87A(income, tax, regime);
  return roundToNearest(afterRebate + Math.round(afterRebate * RULES.cessRate), 10);
}
