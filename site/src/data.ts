import hard from "../../eval/results/b1-llm-only-hard.json";
import samples from "../../eval/results/b1-llm-only.json";
import oracle from "../../eval/results/b3-oracle.json";

export interface BenchRow {
  caseId: string;
  expected: { verdict: string; pay: number; disputed: number };
  llmOnly: { verdict: string; pay: number | null; disputed: number | null };
  verdictOk: boolean;
  payOk: boolean;
  disputedOk: boolean;
}

const allOk = (r: BenchRow) => r.verdictOk && r.payOk && r.disputedOk;
const rows = [...(samples.rows as BenchRow[]), ...(hard.rows as BenchRow[])];

export const bench = {
  model: samples.model.replace("anthropic/", ""),
  total: rows.length,
  llmOnlyCorrect: rows.filter(allOk).length,
  rows,
  allOk,
  oracle: { checks: oracle.checks, agreed: oracle.checks - oracle.mismatches.length, cases: oracle.randomCases, seed: oracle.seed },
};

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export const TRUEFORGE_URL = "https://github.com/truefoundry/trueforge";
