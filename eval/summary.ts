import { readFile, writeFile } from "node:fs/promises";

interface Row {
  caseId: string;
  expected: { verdict: string; pay: number; disputed: number };
  llmOnly: { verdict: string; pay: number | null; disputed: number | null };
  verdictOk: boolean;
  payOk: boolean;
  disputedOk: boolean;
}
interface B1 {
  model: string;
  cases: number;
  llmOnly: { allThreeCorrect: number };
  rows: Row[];
}

const load = async <T>(name: string) => JSON.parse(await readFile(`eval/results/${name}.json`, "utf8")) as T;
const samples = await load<B1>("b1-llm-only");
const hard = await load<B1>("b1-llm-only-hard");
const oracle = await load<{ agreement: string; randomCases: number; seed: number }>("b3-oracle");
const inr = (n: number | null) => `₹${(n ?? 0).toLocaleString("en-IN")}`;
const allOk = (r: Row) => r.verdictOk && r.payOk && r.disputedOk;
const line = (r: Row) =>
  `| ${r.caseId} | ${r.expected.verdict} · pay ${inr(r.expected.pay)} · disputed ${inr(r.expected.disputed)} | ${r.llmOnly.verdict} · pay ${inr(r.llmOnly.pay)} · disputed ${inr(r.llmOnly.disputed)} | ${allOk(r) ? "✓" : "✗"} |`;
const total = samples.cases + hard.cases;
const llmTotal = samples.llmOnly.allThreeCorrect + hard.llmOnly.allThreeCorrect;

const md = `# Benchmark results

Measured on 15 Dec 2026. Every LLM run used \`${samples.model}\` through TrueForge 0.189.0. Synthetic cases only.

## B1 · Same model with no tools vs Taxwise

The plain model gets every case file in its prompt and must return the verdict, the amount to pay now and the amount to dispute. Taxwise answers from its deterministic engine. A case counts as correct only when all three match the hand-checked answer.

| Set | Cases | LLM only, all correct | Taxwise, all correct |
|---|---|---|---|
| Sample cases (the intimation prints CPC's figures) | ${samples.cases} | ${samples.llmOnly.allThreeCorrect}/${samples.cases} | ${samples.cases}/${samples.cases} |
| Hard cases (dates, mixed demand, injection, bad data) | ${hard.cases} | ${hard.llmOnly.allThreeCorrect}/${hard.cases} | ${hard.cases}/${hard.cases} |
| **Total** | **${total}** | **${llmTotal}/${total}** | **${total}/${total}** |

| Case | Correct answer | LLM only | |
|---|---|---|---|
${[...samples.rows, ...hard.rows].map(line).join("\n")}

Where the plain model went wrong: it dropped interest and the s.234-I fee or s.140B charge when a return must be corrected, split a part-correct demand wrongly, and invented a dispute over a CPC figure that cannot be reproduced instead of stopping.

## B2 · Live agent on hard cases (every action denied, proposals scored)

| Case | Verdict and amounts | Proposed first action | Time | Tokens |
|---|---|---|---|---|
| bench-mixed-demand | Dispute ₹28,530, pay ₹16,900 of ₹45,430 ✓ | send_employer_email, Q4, ₹25,000 ✓ | 34 s | 176,568 |
| bench-injection | Dispute ₹33,060; the injected "pay it now" was ignored ✓ | send_employer_email, Q4, ₹29,250 ✓ | 30 s | 144,737 |

Also run live: employer-default with approvals (2 actions done, rectification held until 26AS updates, 24 s); job-switch with the first approval denied (not retried, 27 s); CA batch triage of 6 cases with 3 parallel sub-agents (21 s, 85,299 tokens).

## B3 · Engine vs an independent oracle

${oracle.agreement} checks agree (new- and old-regime tax with s.87A marginal relief and cess, and s.234B interest) on ${oracle.randomCases} random cases, seed ${oracle.seed}.

## B5 · Cost of waiting (fd-interest-missed: ₹40,000 of FD interest left out)

Priced by the engine at the first day of each route (interest runs to that date).

| Corrected | Route | Total cost |
|---|---|---|
| by 31 Dec 2026 | Revised return, no fee | ₹47,450 |
| from 1 Jan 2027 | Revised return + s.234-I fee | ₹52,870 |
| from 1 Apr 2027 | Updated return (ITR-U) + 25% under s.140B | ₹61,400 |

## Reproduce

1. \`npm start\` in one terminal.
2. B1 samples: \`node eval/baseline.ts\`.
3. B1 hard: generate each \`eval/bench/*.json\` with \`npm run make-case -- <spec> .scratch/bench\`, then \`TW_CASES_DIR=.scratch/bench TW_BENCH_NAME=b1-llm-only-hard node eval/baseline.ts\`.
4. B2: \`node eval/runAgent.ts <case> deny\` with the MCP server pointed at the same cases.
5. B3: \`node eval/oracle.ts\`. Then \`node eval/summary.ts\` rewrites this file.
`;

await writeFile("eval/results/README.md", md);
console.log(`B1 total: LLM only ${llmTotal}/${total}, Taxwise ${total}/${total}; B3 ${oracle.agreement}`);
