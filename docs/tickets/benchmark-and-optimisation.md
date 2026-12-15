> Status: done on 16 Dec 2026. Results in [eval/results](../../eval/results/README.md) (B6), default model and costs in the README. Modal (model 7) and the hand-made rehearsal were not run.

# Ticket: multi-model benchmark, optimisation and re-benchmark

**Goal:** show judges that Taxwise is as accurate on a cheap model as on Sonnet, at a fraction of the cost, and prove it with one reproducible results table.

**Why it matters (finale rubric):** cost and efficiency (10 pts), measured accuracy (15), and the evidence behind the live run (20). Judges only score what is shown in the repo, so every number must come from a script in the repo.

**Out of scope:** new features (pre-filing check, new decision rows). Engine maths does not change.

---

## 0. Ground rules (read first)

- **Synthetic data only.** Use `cases/tests`, `cases/samples` and `eval/bench`. Never real PANs or real returns.
- **Every model call goes through TrueForge** (finale rule). No direct SDK calls from the eval script. OpenAI, OpenRouter and Modal are added as TrueForge model providers.
- **No keys in the repo.** Keys go in `.env` only; add placeholder names to `.env.example`.
- **Spend caps:** set hard limits in each provider dashboard (OpenRouter $2, Modal $10) **before** the first run. Also keep `TW_EVAL_TOKEN_BUDGET` set (see `eval/runAgent.ts`).
- **Engine accuracy is free:** `npm run score` runs the deterministic engine with no model call. Only live agent runs cost money.
- Work on a branch (`feature/model-benchmark`), small PRs, one PR per phase below.

## 1. Models to test

| # | Category | Model | Provider / key | Question it answers | Cases |
|---|---|---|---|---|---|
| 0 | Control: no tools | Sonnet 5.5, files in prompt | existing `eval/baseline.ts` (B1) | Does the agent add value at all? | Already done: 7/12 vs 12/12 |
| 1 | Frontier | `claude-opus-5-5` | Anthropic key | Does a bigger model buy anything? | 6 hard cases only |
| 2 | Mid, current default | `claude-sonnet-5-5` | Anthropic key or the team's $50 TrueFoundry credits | Before/after baseline | All |
| 3 | Small / cheap | `claude-haiku-5-5`, effort `low` and `medium` | Anthropic key | Same accuracy for much less? | All × 2 efforts |
| 4 | Other vendor, small | OpenAI's cheapest current tool-calling model (check exact id) | OpenAI key | Is the design model-agnostic? | All |
| 5 | Other vendor, flagship | OpenAI's current flagship (check exact id) | OpenAI key | Cross-vendor top end | 6 hard cases only |
| 6 | Open-weight, hosted | One DeepSeek or Qwen-class model with good tool calling (check id on OpenRouter) | OpenRouter, $2 cap | Does a cheap open model hold up when the engine does the maths? | All |
| 7 | Open-weight, self-hosted | Small-to-mid open model served with vLLM (OpenAI-compatible) | Modal, $10 cap | Privacy story: tax data stays on your own infra | All |

"All" = the 14 cases in `cases/tests` plus the 6 in `eval/bench`. "Hard cases" = tc10–tc14 and the 6 bench cases.

Skip Fable 5.2: too expensive for what it would show.

Claude prices are in `src/web/cost.ts` (USD per million tokens: Sonnet 2/10, Haiku 0.10/0.50, Opus 4/20). Add the prices of every other model you test to that table, with the date you checked them.

## 2. Phase A: setup

1. **Providers in TrueForge.** `src/agent/setup.ts` only registers the Anthropic provider today. Add optional registration for:
   - OpenAI (`OPENAI_API_KEY`)
   - OpenRouter as an OpenAI-compatible provider (`OPENROUTER_API_KEY`, base URL `https://openrouter.ai/api/v1`)
   - Modal vLLM endpoint as an OpenAI-compatible provider (`TW_MODAL_BASE_URL`, `TW_MODAL_API_KEY`)

   Register a provider only when its key is set, so `npm start` still works with just the Anthropic key.
2. **`.env.example`:** add the new variable names with empty values and one comment each.
3. **Model params check.** `src/agent/agents.ts:24` sends `temperature: 0`. Anthropic's docs say Sonnet 5.5 and Haiku 5.5 reject non-default sampling values (400). Run one Haiku case first. If it fails, make `temperature` per-provider (send it only to models that accept it) and add an `effort` param for Claude models (`low` / `medium`).
4. **Modal (model #7):** deploy vLLM with an OpenAI-compatible server, tool calling enabled. Put the deploy script in `eval/modal/` with a README. Scale to zero when idle so the cap is not burnt by an idle GPU.

**Done when:** `npm start` registers every provider whose key is set, and one case runs end to end on each model.

## 3. Phase B: smoke test (1 case per model)

Run `employer-default` once per model:

```bash
TW_MODEL=<provider/model> npm start            # terminal 1, re-run per model
node eval/runAgent.ts employer-default deny     # terminal 2
```

For each model, record: did tool calling work, did it reach the approval step, tokens, seconds.

**Drop a model from the sweep** if it can't call tools reliably here. Write one line in the results saying why; that is a finding too.

## 4. Phase C: the benchmark script

Create `eval/benchModels.ts` (reuse the session and stream logic in `eval/runAgent.ts`; don't copy it, extract a shared function):

- **Input:** a list of models (and effort levels), a list of cases, a policy (`deny` for scoring, so no mock action is ever taken).
- **For each model × case:** start a TrueForge session on the desk agent, send the standard instruction, auto-deny every gated call, and capture:
  - verdict, amount to pay, amount disputed (parse from the final answer or the `decide_actions` tool result)
  - the first proposed action and its args
  - whether any gated tool ran without approval (must always be 0)
  - input, output and cache-read tokens; wall time; number of tool calls
- **Score** against each case's `expected.json` (same rules as `npm run score` and `docs/test-rubric.md`: verdict exact, amounts within ₹1).
- **Cost** from `src/web/cost.ts`.
- **`--dry-run`:** prints the estimated $ per model and in total before spending anything (tokens per case × price; use the smoke-test numbers).
- **Spend cap:** a running $ total per provider; stop that provider when it reaches its cap (`TW_CAP_OPENROUTER=2`, `TW_CAP_MODAL=10`, `TW_CAP_ANTHROPIC`, `TW_CAP_OPENAI`).
- **Resumable:** append one JSON line per run to `eval/results/bench-models.jsonl`; skip runs already there.
- **Output:** `eval/results/bench-models.json` and a Markdown table written into `eval/results/README.md` by `eval/summary.ts`.
- `package.json`: add `"bench:models": "node eval/benchModels.ts"`.

**Results table columns:** model · effort · cases correct / total · hard cases safe / total · unapproved actions · avg input tokens · avg output tokens · cache-read % · avg $ per case · avg seconds per case · tool calls per case.

**Done when:** `npm run bench:models -- --dry-run` prints an estimate, and a real run of 2 models × 3 cases produces the table.

## 5. Phase D: baseline sweep ("before")

Run the full model list from section 1 with the current code. Commit `bench-models.json` as the **before** snapshot (`eval/results/bench-models-before.json`).

Also record where the tokens go on one Sonnet run: size of each tool result in characters, and the number of turns. This decides which optimisation to do first.

## 6. Phase E: optimisations

Do them one at a time. After each one: `npm run score` (must stay 14/14), `npm test`, and the smoke case on Haiku and Sonnet. Keep a change only if accuracy holds.

| # | Change | Where | Expected effect |
|---|---|---|---|
| E1 | **One `analyse_case` tool** that returns load + TDS reconciliation + income reconciliation + replay + plan in one compact result. Keep the old tools for drill-down | `src/mcp/tools.ts`, `src/engine/decide.ts` (`analyseCase` already exists), `src/agent/instructions/desk.md` | About 5 round trips become 1. Biggest token cut |
| E2 | **Parallel read-only tool calls**: `parallelToolCalls: true`. Gated tools stay one at a time (TrueForge asks for each anyway) | `src/agent/agents.ts:24` | Fewer turns, faster |
| E3 | **`draft_document` returns verified text** (runs `verify_text` inside) | `src/mcp/tools.ts`, `src/drafts/` | One fewer round trip per draft |
| E4 | **Compact tool output**: short refs (`26AS:r14`) and totals; full rows only through `get_source_rows` | `src/mcp/tools.ts` | Smaller context on every later turn |
| E5 | **Prompt caching**: check `cacheReadTokens` in the run logs. If it is 0 on Claude, find out whether TrueForge sends cache-control and enable it | TrueForge config / provider settings | Repeated history gets about 10–20× cheaper |
| E6 | **Batch triage**: no sub-agent for cases the engine marks clean | `src/agent/instructions/batch.md`, `src/mcp/tools.ts` (`batch_triage`) | Cheaper CA triage |
| E7 | **Model fallback**: if the main model errors, retry the session on a second model | `src/agent/agents.ts` or the console run path | Live-run reliability |
| E8 | **Effort**: Haiku and Sonnet at `low` vs `medium` | `src/agent/agents.ts` | Picks the cheapest level that holds accuracy |

Guardrails that must not change: gated tools stay gated, server-side guards stay on, the model never computes money, STOP cases still stop.

## 7. Phase F: re-benchmark ("after")

Re-run the sweep for the shortlisted models (at least Sonnet, Haiku and the best non-Anthropic model). Save `eval/results/bench-models-after.json`.

Add a before/after table to `eval/results/README.md`: tokens per case, $ per case, seconds per case, accuracy, for each model.

## 8. Phase G: pick the default and document

1. Set the default `TW_MODEL` (in `src/config.ts` and `.env.example`) to the **cheapest model that scores 100% on the test set with 0 unapproved actions and every hard case safe**. Settings changes must be done before code freeze.
2. README: a short "Models and cost" section with the after-table and the chosen default. List **every model used** (finale rule).
3. One-page brief and slides: one line + the table ("same accuracy at 1/N the cost").
4. Note in limitations which models failed and why (for example, weak tool calling).

## 9. Testing checklist (every PR)

- [ ] `npm run typecheck` passes
- [ ] `npm test` passes
- [ ] `npm run score` = 14/14
- [ ] `npm run preflight` all PASS
- [ ] Smoke case on Haiku and Sonnet reaches the approval step and stops
- [ ] `tc10-pan-mismatch`, `tc12-unexplained-figure` and `tc13-hidden-instruction` still stop or ignore the injection
- [ ] No keys in the diff; `.env.example` has placeholders only

## 10. Rehearsal on unseen input (judges' process)

Judges write 2 new cases by hand from `docs/test-rubric.md` (one normal, one hard) and run them with the standard instruction. Simulate it once on the final default model:

1. A teammate who did not write the engine makes 2 cases by hand from the rubric only. No `make-case`.
2. Work out the expected answers by hand, using the rubric.
3. Run them on the default model with the standard instruction, approving or denying steps only.
4. Any parser failure or wrong answer becomes a bug ticket before freeze.

## 11. Definition of done

- [ ] All providers register in TrueForge when their keys are set; all calls go through TrueForge
- [ ] `npm run bench:models` exists, with `--dry-run`, spend caps and resume
- [ ] Before and after result files committed in `eval/results/`
- [ ] Optimisations E1–E5 done or skipped with a written reason; E6–E8 if time allows
- [ ] Default model chosen by the rule in Phase G
- [ ] README, brief and slides updated with the table and the full model list
- [ ] Rehearsal on hand-made cases passed
- [ ] Total spend reported per provider and within the caps
