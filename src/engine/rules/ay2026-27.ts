export interface Slab {
  upTo: number | null;
  rate: number;
}

export const AY_2026_27 = {
  ay: "2026-27",
  fyStart: "2025-04-01",
  ayStart: "2026-04-01",
  dueDate139_1: "2026-07-31",
  slabs: {
    NEW: [
      { upTo: 400_000, rate: 0 },
      { upTo: 800_000, rate: 0.05 },
      { upTo: 1_200_000, rate: 0.1 },
      { upTo: 1_600_000, rate: 0.15 },
      { upTo: 2_000_000, rate: 0.2 },
      { upTo: 2_400_000, rate: 0.25 },
      { upTo: null, rate: 0.3 },
    ] satisfies Slab[],
    OLD: [
      { upTo: 250_000, rate: 0 },
      { upTo: 500_000, rate: 0.05 },
      { upTo: 1_000_000, rate: 0.2 },
      { upTo: null, rate: 0.3 },
    ] satisfies Slab[],
  },
  standardDeduction: { NEW: 75_000, OLD: 50_000 },
  rebate87A: {
    NEW: { incomeLimit: 1_200_000, maxRebate: 60_000, marginalRelief: true },
    OLD: { incomeLimit: 500_000, maxRebate: 12_500, marginalRelief: false },
  },
  cessRate: 0.04,
  scopeIncomeLimit: 5_000_000,
  chapterVIACaps: { section80C: 150_000, section80D: 25_000, section80TTA: 10_000 },
  interest: {
    monthlyRate: 0.01,
    refundMonthlyRate: 0.005,
    refundMinShareOfTax: 0.1,
    advanceTaxThreshold: 10_000,
    advanceTaxShortfallShare: 0.9,
    principalRoundDownTo: 100,
    interestRoundTo: 10,
  },
  advanceTaxInstalments: [
    { by: "2025-06-15", share: 0.15, months: 3, safeHarbour: 0.12 },
    { by: "2025-09-15", share: 0.45, months: 3, safeHarbour: 0.36 },
    { by: "2025-12-15", share: 0.75, months: 3, safeHarbour: null },
    { by: "2026-03-15", share: 1.0, months: 1, safeHarbour: null },
  ],
  fees: {
    lateFiling234F: { lowIncomeLimit: 500_000, low: 1_000, high: 5_000 },
    lateRevision234I: { lowIncomeLimit: 500_000, low: 1_000, high: 5_000 },
  },
  deadlines: {
    belatedReturn: "2026-12-31",
    revisedFree: "2026-12-31",
    revisedWithFee: "2027-03-31",
    updatedReturnFrom: "2027-04-01",
    updatedReturnLast: "2031-03-31",
    demandResponseDays: 30,
    adjustmentResponseDays: 30,
    rectificationYears: 4,
  },
} as const;

export const ITR_U_TIERS = [
  { withinMonths: 12, rate: 0.25 },
  { withinMonths: 24, rate: 0.5 },
  { withinMonths: 36, rate: 0.6 },
  { withinMonths: 48, rate: 0.7 },
] as const;

export const SECTION_MAP_2025: Record<string, string> = {
  "143(1)": "270(1)",
  "154": "287",
  "234A": "423",
  "234B": "424",
  "234C": "425",
  "244A": "437",
  "245": "438",
  "87A": "156",
  "139(1)": "263(1)",
  "139(4)": "263(4)",
  "139(5)": "263(5)",
  "139(8A)": "263(6)",
  "140B": "267",
  "205": "401",
  "220": "411",
  "16(ia)": "19",
  "115BAC": "202",
};
