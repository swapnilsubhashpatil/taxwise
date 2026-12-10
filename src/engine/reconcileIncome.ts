import type { AisItem, CaseModel } from "../domain/caseModel.ts";
import { rupees } from "../domain/money.ts";
import { fig, sumFigures, type Figure, type Ref } from "../domain/refs.ts";
import type { ReasonCode } from "./reasonCodes.ts";

export type IncomeCategory = "interestSavings" | "interestDeposits" | "dividends";

const CATEGORY_CODES: Record<IncomeCategory, string[]> = {
  interestSavings: ["SFT-016(SB)"],
  interestDeposits: ["SFT-016(TD)", "TDS-194A"],
  dividends: ["SFT-015", "TDS-194"],
};

export const MISMATCH_TOLERANCE = rupees(100);

export interface AisFinding {
  item: AisItem;
  reason: Extract<ReasonCode, "AIS_DUPLICATE" | "AIS_OTHER_PERSON" | "AIS_OWNERSHIP_UNCLEAR">;
  feedbackOption: "DUPLICATE" | "OTHER_PAN" | null;
  question: string | null;
}

export interface CategoryLine {
  category: IncomeCategory;
  ais: Figure;
  filed: Figure;
  underReported: Figure;
}

export interface IncomeReconciliation {
  lines: CategoryLine[];
  findings: AisFinding[];
  totalUnderReported: Figure;
}

export const answerKey = (item: AisItem): string => `ais:row${item.index}`;

export function reconcileIncome(c: CaseModel): IncomeReconciliation {
  const findings: AisFinding[] = [];
  const counted: AisItem[] = [];
  const seen = new Set<string>();

  for (const item of c.ais) {
    const signature = `${item.infoCode}|${item.sourceId}|${item.amount.value}`;
    if (seen.has(signature)) {
      findings.push({ item, reason: "AIS_DUPLICATE", feedbackOption: "DUPLICATE", question: null });
      continue;
    }
    seen.add(signature);
    const answer = c.answers[answerKey(item)]?.toUpperCase();
    if (/other pan|not mine|another person/i.test(item.remarks) || answer === "OTHER") {
      findings.push({ item, reason: "AIS_OTHER_PERSON", feedbackOption: "OTHER_PAN", question: null });
      continue;
    }
    if (/joint/i.test(item.remarks) && answer !== "SELF") {
      findings.push({
        item,
        reason: "AIS_OWNERSHIP_UNCLEAR",
        feedbackOption: null,
        question: `AIS ${item.ref} (${item.description}, ${item.sourceName}) is from a joint account. Who funded the deposit: you (SELF) or the other holder (OTHER)?`,
      });
      continue;
    }
    counted.push(item);
  }

  const filed = c.filed;
  const lines = (Object.keys(CATEGORY_CODES) as IncomeCategory[]).map((category): CategoryLine => {
    const items = counted.filter((i) => CATEGORY_CODES[category].includes(i.infoCode));
    const perSource = new Map<string, Figure>();
    for (const item of items) {
      const current = perSource.get(item.sourceId);
      if (!current || item.amount.value > current.value) perSource.set(item.sourceId, fig(item.amount.value, item.ref));
    }
    const ais = sumFigures([...perSource.values()]);
    const filedFigure = filed ? filed.otherSources[category] : fig(0);
    const gap = ais.value - filedFigure.value;
    const refs: Ref[] = [...ais.refs, ...filedFigure.refs];
    return { category, ais, filed: filedFigure, underReported: fig(gap > MISMATCH_TOLERANCE ? gap : 0, ...refs) };
  });

  return { lines, findings, totalUnderReported: sumFigures(lines.map((l) => l.underReported)) };
}
