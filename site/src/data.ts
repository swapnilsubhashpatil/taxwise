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
  sampleTotal: samples.cases,
  sampleLlm: samples.llmOnly.allThreeCorrect,
  hardTotal: hard.cases,
  hardLlm: hard.llmOnly.allThreeCorrect,
  rows,
  allOk,
  oracle: { agreement: oracle.agreement, cases: oracle.randomCases, seed: oracle.seed },
};
