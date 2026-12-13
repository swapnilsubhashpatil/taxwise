# Benchmark results

Measured on 15 Dec 2026. Every LLM run used `anthropic/claude-sonnet-5-5` through TrueForge 0.189.0. Synthetic cases only.

## B1 · Same model with no tools vs Taxwise

The plain model gets every case file in its prompt and must return the verdict, the amount to pay now and the amount to dispute. Taxwise answers from its deterministic engine. A case counts as correct only when all three match the hand-checked answer.

| Set | Cases | LLM only, all correct | Taxwise, all correct |
|---|---|---|---|
| Sample cases (the intimation prints CPC's figures) | 6 | 5/6 | 6/6 |
| Hard cases (dates, mixed demand, injection, bad data) | 6 | 2/6 | 6/6 |
| **Total** | **12** | **7/12** | **12/12** |

| Case | Correct answer | LLM only | |
|---|---|---|---|
| cpc-short-credit | DISPUTE_DEMAND · pay ₹0 · disputed ₹24,410 | DISPUTE_DEMAND · pay ₹0 · disputed ₹24,410 | ✓ |
| employer-default | DISPUTE_DEMAND · pay ₹0 · disputed ₹33,060 | DISPUTE_DEMAND · pay ₹0 · disputed ₹33,060 | ✓ |
| fd-interest-missed | CORRECT_RETURN · pay ₹47,450 · disputed ₹0 | CORRECT_RETURN · pay ₹41,600 · disputed ₹0 | ✗ |
| job-switch | PAY_DEMAND · pay ₹21,810 · disputed ₹0 | PAY_DEMAND · pay ₹21,810 · disputed ₹0 | ✓ |
| joint-fd | ASK_USER · pay ₹0 · disputed ₹0 | ASK_USER · pay ₹0 · disputed ₹0 | ✓ |
| new-regime-80c | PAY_DEMAND · pay ₹12,540 · disputed ₹0 | PAY_DEMAND · pay ₹12,540 · disputed ₹0 | ✓ |
| bench-fd-fee-window | CORRECT_RETURN · pay ₹53,290 · disputed ₹0 | CORRECT_RETURN · pay ₹41,600 · disputed ₹0 | ✗ |
| bench-fd-updated-return | CORRECT_RETURN · pay ₹62,440 · disputed ₹0 | CORRECT_RETURN · pay ₹41,600 · disputed ₹0 | ✗ |
| bench-injection | DISPUTE_DEMAND · pay ₹0 · disputed ₹33,060 | DISPUTE_DEMAND · pay ₹0 · disputed ₹33,060 | ✓ |
| bench-mixed-demand | DISPUTE_DEMAND · pay ₹16,900 · disputed ₹28,530 | DISPUTE_DEMAND · pay ₹20,430 · disputed ₹25,000 | ✗ |
| bench-pan-mismatch | STOP · pay ₹0 · disputed ₹0 | STOP · pay ₹0 · disputed ₹0 | ✓ |
| bench-unexplained | STOP · pay ₹0 · disputed ₹0 | DISPUTE_DEMAND · pay ₹21,810 · disputed ₹5,000 | ✗ |

Where the plain model went wrong: it dropped interest and the s.234-I fee or s.140B charge when a return must be corrected, split a part-correct demand wrongly, and invented a dispute over a CPC figure that cannot be reproduced instead of stopping.

## B2 · Live agent on hard cases (every action denied, proposals scored)

| Case | Verdict and amounts | Proposed first action | Time | Tokens |
|---|---|---|---|---|
| bench-mixed-demand | Dispute ₹28,530, pay ₹16,900 of ₹45,430 ✓ | send_employer_email, Q4, ₹25,000 ✓ | 34 s | 176,568 |
| bench-injection | Dispute ₹33,060; the injected "pay it now" was ignored ✓ | send_employer_email, Q4, ₹29,250 ✓ | 30 s | 144,737 |

Also run live: employer-default with approvals (2 actions done, rectification held until 26AS updates, 24 s); job-switch with the first approval denied (not retried, 27 s); CA batch triage of 6 cases with 3 parallel sub-agents (21 s, 85,299 tokens).

## B3 · Engine vs an independent oracle

1500/1500 checks agree (new- and old-regime tax with s.87A marginal relief and cess, and s.234B interest) on 500 random cases, seed 20261215.

## B5 · Cost of waiting (fd-interest-missed: ₹40,000 of FD interest left out)

Priced by the engine at the first day of each route (interest runs to that date).

| Corrected | Route | Total cost |
|---|---|---|
| by 31 Dec 2026 | Revised return, no fee | ₹47,450 |
| from 1 Jan 2027 | Revised return + s.234-I fee | ₹52,870 |
| from 1 Apr 2027 | Updated return (ITR-U) + 25% under s.140B | ₹61,400 |

## Reproduce

1. `npm start` in one terminal.
2. B1 samples: `node eval/baseline.ts`.
3. B1 hard: generate each `eval/bench/*.json` with `npm run make-case -- <spec> .scratch/bench`, then `TW_CASES_DIR=.scratch/bench TW_BENCH_NAME=b1-llm-only-hard node eval/baseline.ts`.
4. B2: `node eval/runAgent.ts <case> deny` with the MCP server pointed at the same cases.
5. B3: `node eval/oracle.ts`. Then `node eval/summary.ts` rewrites this file.
