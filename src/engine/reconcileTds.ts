import type { CaseModel, Quarter } from "../domain/caseModel.ts";
import { fig, sumFigures, type Figure } from "../domain/refs.ts";
import { creditableTds } from "../parsers/form26as.ts";
import type { ReasonCode } from "./reasonCodes.ts";

export interface QuarterLine {
  quarter: Quarter;
  form16Deducted: Figure | null;
  in26asCreditable: Figure;
  statuses: string[];
}

export interface TanReconciliation {
  tan: string;
  name: string;
  kind: "SALARY" | "OTHER";
  claimed: Figure;
  creditable26as: Figure;
  deducted26as: Figure;
  form16Deducted: Figure | null;
  expectedCredit: Figure;
  shortfall: Figure;
  missingQuarters: Quarter[];
  reason: ReasonCode;
}

export interface TdsReconciliation {
  byTan: TanReconciliation[];
  totalClaimed: Figure;
  totalExpectedCredit: Figure;
  quarters: Record<string, QuarterLine[]>;
}

export function reconcileTds(c: CaseModel): TdsReconciliation {
  const filed = c.filed;
  const rows = c.form26as?.rows ?? [];
  const claims = [
    ...(filed?.employers ?? []).map((e) => ({ tan: e.tan, name: e.name, kind: "SALARY" as const, claimed: e.tdsClaimed })),
    ...(filed?.otherTds ?? []).map((t) => ({ tan: t.tan, name: t.name, kind: "OTHER" as const, claimed: t.tdsClaimed })),
  ];
  const quarters: Record<string, QuarterLine[]> = {};

  const byTan = claims.map((claim): TanReconciliation => {
    const tanRows = rows.filter((r) => r.tan === claim.tan);
    const creditable26as = fig(tanRows.reduce((t, r) => t + creditableTds(r), 0), ...tanRows.map((r) => r.taxDeducted.refs[0]!));
    const deducted26as = sumFigures(tanRows.map((r) => r.taxDeducted));
    const form16 = c.form16.find((f) => f.tan === claim.tan) ?? null;
    const form16Deducted = form16 ? sumFigures(form16.quarters.map((q) => q.taxDeducted)) : null;

    const lines: QuarterLine[] = ([1, 2, 3, 4] as Quarter[]).map((quarter) => {
      const qRows = tanRows.filter((r) => r.quarter === quarter);
      const f16 = form16?.quarters.find((q) => q.quarter === quarter) ?? null;
      return {
        quarter,
        form16Deducted: f16 ? f16.taxDeducted : null,
        in26asCreditable: fig(qRows.reduce((t, r) => t + creditableTds(r), 0), ...qRows.map((r) => r.taxDeducted.refs[0]!)),
        statuses: [...new Set(qRows.map((r) => r.status))],
      };
    });
    quarters[claim.tan] = lines;

    const missingQuarters = lines
      .filter((l) => (l.form16Deducted?.value ?? 0) > l.in26asCreditable.value)
      .map((l) => l.quarter);
    const expected = Math.min(claim.claimed.value, creditable26as.value);
    const expectedCredit = fig(expected, ...claim.claimed.refs, ...creditable26as.refs);
    const shortfall = fig(claim.claimed.value - expected, ...claim.claimed.refs, ...creditable26as.refs);

    return {
      tan: claim.tan,
      name: claim.name,
      kind: claim.kind,
      claimed: claim.claimed,
      creditable26as,
      deducted26as,
      form16Deducted,
      expectedCredit,
      shortfall,
      missingQuarters,
      reason: classify(claim.claimed.value, creditable26as.value, form16Deducted?.value ?? null, tanRows.some((r) => r.status === "U")),
    };
  });

  return {
    byTan,
    totalClaimed: sumFigures(byTan.map((t) => t.claimed)),
    totalExpectedCredit: sumFigures(byTan.map((t) => t.expectedCredit)),
    quarters,
  };
}

function classify(claimed: number, creditable: number, form16: number | null, hasUnmatched: boolean): ReasonCode {
  if (claimed === creditable) return "TDS_MATCHED";
  if (claimed < creditable) return "TDS_UNDER_CLAIMED";
  if (form16 !== null && form16 >= claimed) return hasUnmatched ? "TDS_UNMATCHED_IN_26AS" : "TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT";
  return "TDS_OVER_CLAIMED";
}
