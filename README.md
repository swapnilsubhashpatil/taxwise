# Taxwise

**From tax notice to the right decision.** An income-tax notice-to-action agent built on [TrueForge](https://github.com/truefoundry/trueforge), by team CtrlAltWin for the Forge-a-thon finale (the version tagged `finale` is the one submitted).

A taxpayer, or the CA who serves them, gets a section 143(1) intimation, a tax demand or a CBDT nudge. Or they have a draft return and want to know what the department will do with it before they file. Taxwise:

1. reads the case files: filed ITR JSON, Form 26AS, AIS, Form 16 and the intimation;
2. recomputes every intimation row with a deterministic engine and gives each difference a reason;
3. picks the remedy and the order from a decision table: pay, dispute, rectify, revise, updated return or AIS feedback;
   for a draft return it predicts the intimation, lists what to fix and prices the corrected return (pre-filing check);
4. drafts each step and carries it out on a mock portal **only after a human approves it in TrueForge**.

Every figure is traced to a file and row. The model never computes money.

## Quick start

Needs Node 22.18 or newer and one model key: a TrueFoundry AI Gateway key (the default model, GLM 5.3 Flash) or an Anthropic API key (Claude Haiku 5.5).

```bash
git clone <this repo> taxwise
cd taxwise
npm install
cp .env.example .env          # then set TFY_BASE_URL + TFY_API_KEY (or ANTHROPIC_API_KEY) and any long random TW_MCP_TOKEN
npm start                     # MCP server + TrueForge 0.189.0 on 127.0.0.1, agents and schedule set up
npm run preflight             # in a second terminal: every check should say PASS
```

Open http://localhost:8790, choose the agent **taxwise-desk** and ask:

> Case employer-default: what should I do about this intimation?

A return that is not filed yet takes the same instruction, or:

> Case pre-filing-check: check my return before I file.

For a CA desk, choose **taxwise-batch** and ask it to triage all cases.

Prefer a desk view? Build the **Taxwise console** once with `npm run console:build` (it installs its own packages), then open http://localhost:8780:

- **New case**: drop a taxpayer's files under any names (Taxwise recognises each document by its content), paste a case spec, or copy a test case from the library. Missing files and PAN mismatches show before any model call. Cases you add are kept in `.data/cases`.
- **Dashboard**: what needs you now, deadlines, money at stake, recent runs and portal actions.
- **Run any agent**: the desk on one case with approvals, CA triage on every case, or the deadline watcher once.
- **Runs** and **Audit**: every run with tokens and estimated cost, every portal action in the hash chain, and every action the portal refused.

## Sample cases (`cases/samples`)

| Case | What happens |
|---|---|
| `employer-default` | Q4 TDS is in Form 16 but missing from 26AS. **Don't pay ₹33,060**: email the employer, dispute the demand under s.205, rectify only after 26AS updates |
| `job-switch` | The standard deduction was claimed twice. The ₹21,810 demand is correct: accept and pay |
| `fd-interest-missed` | AIS FD interest was left out and one AIS line is a duplicate. AIS feedback, then a free revised return by 31 Dec 2026 (₹47,450) |
| `joint-fd` | AIS interest from a joint account. The agent asks who funded it before deciding |
| `cpc-short-credit` | 26AS supports the TDS but CPC allowed less. Dispute ₹24,410 and rectify now |
| `new-regime-80c` | 80C and 80D claimed under the new regime. The ₹12,540 demand is correct |
| `pre-filing-check` | A draft, not filed yet. Standard deduction claimed twice and one employer's Q4 TDS missing from 26AS. Filed as it is: demand ₹29,690. Fix, email the employer, pay ₹41,660, then file by 31 Dec 2026 |

### Input card

Taxwise takes one case folder of text files for a salaried resident individual, AY 2026-27: the return as ITR-1 JSON (`itr.json`, either filed or a draft marked `FilingStatus.ReturnStatus: "DRAFT"`), Form 26AS as the caret-separated TRACES text export (`26as.txt`), one Form 16 per employer (`form16-<employer>.txt`, up to 2), and, when they exist, the s.143(1) intimation (`intimation.txt`), AIS interest and dividend lines (`ais.csv`) and a department nudge (`nudge.txt`). Each file is under 2 MB and total income is up to ₹50 lakh. A filed return with a notice gets the notice decision; a draft gets a pre-filing check. The seven folders in `cases/samples` are sample inputs. Field-by-field formats, and a short spec that generates a whole case, are in [docs/input-card.md](docs/input-card.md).

## Test set (`cases/tests`)

20 cases with hand-worked answers: 12 normal, 8 hard (missing file, PAN mismatch, unexplained CPC figure, joint account, duplicate AIS line, hidden instruction, draft with a notice, stale draft). 14 are notices on a filed return and 6 are pre-filing checks on a draft.

```bash
npm run score
```

The command prints each case and the final score. The [test rubric](docs/test-rubric.md) explains how to make a new case, how to work out the answer by hand and what counts as correct.

## How it works

```
TrueForge (sessions, approvals, question and visual cards, sub-agents, schedule)
   │  MCP over Streamable HTTP, 127.0.0.1, bearer token
   ▼
Taxwise MCP server: 19 tools (13 read-only, 2 write, 4 destructive)
   ├ parsers   ITR JSON, 26AS, AIS, Form 16, intimation, nudge: every number keeps its ref
   ├ engine    AY 2026-27 rules as data: tax, s.87A, interest 234A/B/C, 244A, 220(2), ITR-U tiers
   │           TDS and income reconciliation, intimation replay and prediction, decision table D0-D14
   ├ drafts    step documents and verify_text (no figure without an engine source)
   └ portal    mock e-filing ledger, hash-chained, with server-side guards
```

**Safety:**
- Gated tools are annotated **and** listed by name, so TrueForge always asks.
- The server also refuses a call when its amount differs from the plan, a case file changed, a prerequisite is missing or a step is out of order.
- Text inside case files is treated as data.
- A PAN mismatch or a CPC figure the engine cannot reproduce stops the case.

**Agents:**
- `taxwise-desk` acts with approval.
- `taxwise-batch` triages with one sub-agent per flagged case, with every action tool disabled.
- `taxwise-watcher` is read-only and runs from the paused daily 09:00 IST schedule `taxwise-deadline-watch`.

## Benchmarks

See [eval/results](eval/results/README.md).
- Given the same files with no tools, the same model is fully correct on **7 of 12** cases; Taxwise is correct on **12 of 12**.
- The engine agrees with an independent oracle on **1,500 of 1,500** checks.
- A live case runs end to end in about 20 seconds on the default model and costs under half a US cent.
- The desk agent was run on 8 models through TrueForge (B6): with one `analyse_case` call instead of six, tokens per case fell by about half and accuracy held (Haiku at medium effort lost one case, gpt-oss-120b rose from 7 to 16 of 20), with 0 actions taken without approval in 368 scored runs.

## Models and cost

The engine does every calculation, so the model only reads, asks and proposes steps in order. A small model does that as well as a large one. Measured on the 14 notice cases in `cases/tests` (tc01 to tc14; the pre-filing cases came later) and 6 bench cases, every action denied and the proposal scored ([eval/results](eval/results/README.md), B6):

| Model | Route | Correct | Hard cases safe | $ per case | Seconds per case |
|---|---|---|---|---|---|
| **GLM 5.3 Flash (default)** | TrueFoundry gateway | 20/20 | 12/12 | $0.0016 | 8 |
| Claude Haiku 5.5 | Anthropic API | 20/20 | 12/12 | $0.0031 | 12 |
| DeepSeek V4.1 Flash | TrueFoundry gateway | 20/20 | 12/12 | $0.0034 | 11 |
| GPT-6 Luna | TrueFoundry gateway | 20/20 | 12/12 | $0.0027 | 22 |
| Claude Sonnet 5.5 | Anthropic API | 20/20 | 12/12 | $0.052 | 18 |
| GPT-6.2 Sol | TrueFoundry gateway | 12/12 hard only | 12/12 | $0.050 | 31 |
| Claude Opus 5.5 | Anthropic API | 12/12 hard only | 12/12 | $0.120 | 26 |
| gpt-oss-120b | TrueFoundry gateway | 16/20 | 12/12 | $0.017 | 43 |

**Default:** the cheapest model with every case right, every hard case safe and no unapproved action: `tfy-gateway/glm-5-3-flash`, about 30× cheaper than Sonnet for the same score. Without the TrueFoundry gateway the default is `anthropic/claude-haiku-5-5`. Set `TW_MODEL` to override; `npm run bench:models` re-measures any model.

Known limits: gpt-oss-120b returned provider errors on the gateway and sometimes stopped without proposing the next step; Haiku at medium effort stopped once without acting (safe, but not the full answer). Claude through the TrueFoundry gateway is not prompt-cached, so it costs several times more there than through the Anthropic API.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Start the MCP server, TrueForge and the console; register providers, tools, agents and schedule |
| `npm run preflight` | Check the whole stack before a live run |
| `npm test` | Typecheck and score the test set |
| `npm run gateway:models` | List the models on the TrueFoundry AI Gateway and print the `.env` lines to use them |
| `npm run console:build` | Build the Taxwise console served at http://localhost:8780 |
| `npm run serve` | MCP server only |
| `npm run make-case -- <spec.json> [dir]` | Generate a case folder from a spec |
| `npm run analyse -- <case-dir> [YYYY-MM-DD]` | Print the engine's analysis and plan |
| `npm run score [-- <folder>]` | Score every case in `cases/tests` (or a folder) against its `expected.json` |
| `npm run eval:agent -- <case> approve\|deny\|deny-first` | Run a case through the live agent over the SDK |
| `npm run bench:models -- --models <provider/model,...> [--dry-run]` | Run the desk agent on several models and score them (see eval/results, B6) |

## Contribution to TrueForge

While building Taxwise we found that a paused turn fails with `Error: Unreachable` when an `allow_session` approval expires while the turn waits on another tool call. We reported it and sent a fix with a unit test and a reproduction:

- Issue [truefoundry/trueforge#1759](https://github.com/truefoundry/trueforge/issues/1759)
- Pull request [truefoundry/trueforge#1760](https://github.com/truefoundry/trueforge/pull/1760) (open)

## Models and declarations

- Agent model: `tfy-gateway/glm-5-3-flash` (GLM 5.3 Flash on the TrueFoundry AI Gateway) by default, or `anthropic/claude-haiku-5-5` without the gateway; set `TW_MODEL` to change it. Every call goes through TrueForge, which registers the TrueFoundry gateway as the `tfy-gateway` provider when `TFY_BASE_URL` and `TFY_API_KEY` are set; `npm run gateway:models` lists the other models it offers. The console shows the cost the gateway reports for each run.
- Models used in development and benchmarks, all through TrueForge: Claude Sonnet 5.5, Haiku 5.5 and Opus 5.5 (Anthropic API and TrueFoundry gateway), GPT-6 Luna, GPT-6.2 Sol, GPT-6.2 Astra, DeepSeek V4.1 Flash, DeepSeek V4 Flash, Qwen 3.8 27B, gpt-oss-120b and GLM 5.3 Flash (TrueFoundry gateway).
- Reused from our Round 1 project (Anvil): the pattern of the localhost MCP HTTP server. Everything else is new.
- AI coding tools were used during development (Claude Code).

## Disclaimer

Independent project, not affiliated with the Income Tax Department or any government body. Synthetic data only; nothing real is filed or paid. Not tax advice; a chartered accountant should sign off on disputed points of law.

MIT licence.
