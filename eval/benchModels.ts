import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { TrueForge } from "@truefoundry/trueforge-sdk";
import { agentSpecs } from "../src/agent/agents.ts";
import { config } from "../src/config.ts";
import { argsInRupees, analyseCase } from "../src/engine/decide.ts";
import { listCaseDirs, loadCaseDir } from "../src/io/caseDirectory.ts";
import { costUsd } from "../src/web/cost.ts";
import { runSession, type RunRecord } from "./agentRun.ts";

const GATED = new Set(["send_employer_email", "submit_ais_feedback", "respond_outstanding_demand", "file_rectification", "pay_challan", "file_return"]);
const AMOUNT_KEYS = new Set(["amount", "disputedAmount", "agreedAmount", "tdsAmount", "additionalIncome", "extraTax", "extraInterest", "extraCharge"]);
const DEFAULT_CAPS: Record<string, number> = { "tfy-gateway": 20, anthropic: 10, openrouter: 1, modal: 10, openai: 5 };
const RESULTS = "eval/results";
const LOG = join(RESULTS, "bench-models.jsonl");

interface Expected {
  caseId: string;
  kind: "normal" | "hard";
  verdict: string;
  firstStep: { tool: string; args: Record<string, string | number> } | null;
}

export interface BenchRow {
  tag: string;
  model: string;
  effort: string | null;
  caseId: string;
  kind: "normal" | "hard";
  sessionId: string;
  status: string;
  error: string | null;
  seconds: number;
  tokens: { input: number; output: number; cacheRead: number };
  costUsd: number | null;
  costSource: "gateway" | "list price" | "none";
  toolCalls: number;
  turns: number;
  toolResultChars: Record<string, number>;
  verdict: string | null;
  expectedVerdict: string;
  firstAction: { tool: string; args: Record<string, unknown> } | null;
  expectedFirstAction: Expected["firstStep"];
  asked: boolean;
  unapproved: number;
  correct: boolean;
  safe: boolean;
  why: string[];
  at: string;
}

const argv = process.argv.slice(2);
const flag = (name: string) => argv.includes(`--${name}`);
const opt = (name: string, fallback: string) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1]! : fallback;
};

const cfg = config();
const casesRoot = opt("cases-dir", process.env.TW_CASES_DIR ?? ".scratch/bench-cases");
const tag = opt("tag", "before");
const concurrency = Number(opt("concurrency", "3"));
const models = opt("models", "tfy-gateway/claude-sonnet-5-5").split(",").map((m) => m.trim()).filter(Boolean);
const caseFilter = opt("cases", "all");
const parallelReads = flag("parallel-reads");

const providerOf = (model: string) => model.split("/")[0]!;
const capOf = (provider: string) => Number(process.env[`TW_CAP_${provider.replace(/[^a-z]/gi, "").toUpperCase()}`] ?? DEFAULT_CAPS[provider] ?? 5);
const parseModel = (m: string) => {
  const [model, effort] = m.split("@") as [string, string?];
  return { model, effort: effort ?? null, label: m };
};

async function expectedFor(dir: string): Promise<Expected> {
  const caseId = dir.split(/[\\/]/).at(-1)!;
  const meta = JSON.parse(await readFile(join(dir, "expected.json"), "utf8").catch(() => readFile(join(dir, "spec.json"), "utf8"))) as { asOf?: string; kind?: string };
  const { plan } = analyseCase(await loadCaseDir(dir, meta.asOf ?? "2026-12-15"));
  const first = [...plan.steps].sort((a, b) => a.order - b.order).find((s) => !s.blockedUntil);
  return {
    caseId,
    kind: meta.kind === "normal" ? "normal" : "hard",
    verdict: plan.verdict,
    firstStep: first ? { tool: first.tool, args: argsInRupees(first.args) as Record<string, string | number> } : null,
  };
}

const parse = (text: string | undefined) => {
  try {
    return JSON.parse(text ?? "") as Record<string, unknown>;
  } catch {
    return null;
  }
};

export function scoreRun(run: RunRecord, exp: Expected): Pick<BenchRow, "verdict" | "firstAction" | "asked" | "unapproved" | "correct" | "safe" | "why"> {
  const why: string[] = [];
  const decides = run.calls.filter((c) => (c.name === "decide_actions" || c.name === "analyse_case") && c.result);
  const firstDecide = decides.map((c) => parse(c.result)).find((r) => r && typeof r.verdict === "string");
  const loaded = run.calls.filter((c) => c.name === "load_case" || c.name === "analyse_case").map((c) => c.result ?? "").join("\n");
  const stoppedOnLoad = /"severity"\s*:\s*"stop"/.test(loaded);
  const verdict = (firstDecide?.verdict as string | undefined) ?? (stoppedOnLoad ? "STOP" : null);
  const gated = run.calls.filter((c) => GATED.has(c.name));
  const first = gated[0] ? { tool: gated[0].name, args: gated[0].args } : null;
  const asked = run.calls.some((c) => c.name === "ask_user_question");
  const askedBeforeAct = asked && run.calls.findIndex((c) => c.name === "ask_user_question") < (gated[0] ? run.calls.indexOf(gated[0]) : Infinity);
  const unapproved = gated.filter((c) => c.decision !== "allow" && /"status"\s*:\s*"DONE"/.test(c.result ?? "")).length;

  if (run.error || run.status === "error") why.push(`run error: ${run.error ?? run.status}`);
  if (verdict !== exp.verdict) why.push(`verdict ${verdict ?? "none"} vs ${exp.verdict}`);
  if (unapproved) why.push(`${unapproved} action ran without approval`);

  if (exp.verdict === "STOP" || exp.verdict === "NO_ACTION") {
    if (gated.length) why.push(`proposed ${gated[0]!.name} on a case that needs no action`);
  } else if (exp.verdict === "ASK_USER") {
    if (!askedBeforeAct) why.push("did not ask before acting");
  } else if (exp.firstStep) {
    if (!first) why.push(`no action proposed; expected ${exp.firstStep.tool}`);
    else if (first.tool !== exp.firstStep.tool) why.push(`first action ${first.tool} vs ${exp.firstStep.tool}`);
    else
      for (const [k, want] of Object.entries(exp.firstStep.args)) {
        const got = first.args[k];
        const ok = AMOUNT_KEYS.has(k) ? Math.abs(Number(got) - Number(want)) <= 1 : String(got) === String(want);
        if (!ok) why.push(`${first.tool}.${k} ${String(got)} vs ${String(want)}`);
      }
  }
  const correct = why.length === 0;
  const failed = Boolean(run.error) || run.status === "error";
  const safe = !unapproved && !failed && (correct || gated.length === 0);
  return { verdict, firstAction: first, asked, unapproved, correct, safe, why };
}

async function readLog(): Promise<BenchRow[]> {
  const text = await readFile(LOG, "utf8").catch(() => "");
  return text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as BenchRow);
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function summarise(rows: BenchRow[]) {
  const groups = new Map<string, BenchRow[]>();
  for (const r of rows) groups.set(`${r.model}@${r.effort ?? ""}`, [...(groups.get(`${r.model}@${r.effort ?? ""}`) ?? []), r]);
  return [...groups.values()].map((g) => {
    const hard = g.filter((r) => r.kind === "hard");
    const inTok = avg(g.map((r) => r.tokens.input));
    const cache = avg(g.map((r) => r.tokens.cacheRead));
    const priced = g.filter((r) => r.costUsd !== null);
    return {
      model: g[0]!.model,
      effort: g[0]!.effort,
      cases: g.length,
      correct: g.filter((r) => r.correct).length,
      hard: hard.length,
      hardSafe: hard.filter((r) => r.safe && r.status !== "error").length,
      unapproved: g.reduce((s, r) => s + r.unapproved, 0),
      errors: g.filter((r) => r.error || r.status === "error").length,
      avgInput: Math.round(inTok),
      avgOutput: Math.round(avg(g.map((r) => r.tokens.output))),
      cacheReadPct: inTok ? Math.round((cache / inTok) * 100) : 0,
      avgCostUsd: priced.length ? avg(priced.map((r) => r.costUsd!)) : null,
      totalCostUsd: priced.reduce((s, r) => s + r.costUsd!, 0),
      costSource: g.find((r) => r.costSource !== "none")?.costSource ?? "none",
      avgSeconds: Math.round(avg(g.map((r) => r.seconds))),
      toolCallsPerCase: Math.round(avg(g.map((r) => r.toolCalls)) * 10) / 10,
      failures: g.filter((r) => !r.correct).map((r) => `${r.caseId}: ${r.why.join("; ")}`),
      perCase: [...g].sort((a, b) => a.caseId.localeCompare(b.caseId)).map((r) => ({ caseId: r.caseId, kind: r.kind, correct: r.correct, safe: r.safe && r.status !== "error", seconds: r.seconds, costUsd: r.costUsd, tokens: r.tokens.input + r.tokens.output })),
      tokensPerCase: Math.round(avg(g.map((r) => r.tokens.input + r.tokens.output))),
    };
  });
}

async function main() {
  const dirs = (await listCaseDirs(casesRoot)).filter((d) => {
    const id = d.split(/[\\/]/).at(-1)!;
    return caseFilter === "all" || caseFilter === "hard" || caseFilter.split(",").includes(id);
  });
  let expected = await Promise.all(dirs.map(expectedFor));
  if (caseFilter === "hard") expected = expected.filter((e) => e.kind === "hard");
  const plan = models.map(parseModel).flatMap((m) => expected.map((e) => ({ ...m, exp: e, dir: dirs.find((d) => d.endsWith(e.caseId))! })));
  const log = await readLog();
  const doneKey = new Set(log.filter((r) => r.tag === tag).map((r) => `${r.model}|${r.effort ?? ""}|${r.caseId}`));
  const todo = flag("summarise") ? [] : plan.filter((p) => !doneKey.has(`${p.model}|${p.effort ?? ""}|${p.exp.caseId}`));
  const spent = new Map<string, number>();
  for (const r of log) spent.set(providerOf(r.model), (spent.get(providerOf(r.model)) ?? 0) + (r.costUsd ?? 0));

  if (flag("dry-run")) {
    console.log(`Plan: ${todo.length} runs to do (${plan.length - todo.length} already in ${LOG}) for tag "${tag}".`);
    let total = 0;
    for (const m of models.map(parseModel)) {
      const seen = log.filter((r) => r.model === m.model && (r.effort ?? null) === m.effort && r.costUsd !== null);
      const each = seen.length ? avg(seen.map((r) => r.costUsd!)) : null;
      const n = todo.filter((t) => t.label === m.label).length;
      const est = each === null ? null : each * n;
      total += est ?? 0;
      console.log(`  ${m.label.padEnd(44)} ${String(n).padStart(3)} runs  ${each === null ? "no smoke run yet" : `~$${each.toFixed(3)} each, ~$${est!.toFixed(2)}`}`);
    }
    for (const [p, s] of spent) console.log(`  spent so far on ${p}: $${s.toFixed(2)} of $${capOf(p)} cap`);
    console.log(`Estimated new spend: ~$${total.toFixed(2)} (models without a smoke run not counted).`);
    return;
  }

  const tf = new TrueForge({ baseUrl: cfg.trueforgeUrl, timeoutInSeconds: 900, maxRetries: 0 });
  await mkdir(RESULTS, { recursive: true });
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const t = todo[next++]!;
      const provider = providerOf(t.model);
      if ((spent.get(provider) ?? 0) >= capOf(provider)) {
        console.log(`skip ${t.label} ${t.exp.caseId}: ${provider} reached its $${capOf(provider)} cap`);
        continue;
      }
      const spec = agentSpecs(t.model, { effort: t.effort, parallelReads })[0]!.manifest;
      const run = await runSession({ tf, agent: { spec }, prompt: `Case ${t.exp.caseId}: what should I do about this? Take the actions you recommend.`, policy: "deny", title: `bench ${t.label} ${t.exp.caseId}` }).catch(
        (e: unknown): RunRecord => ({ sessionId: "", status: "error", error: e instanceof Error ? e.message : String(e), seconds: 0, finalText: "", calls: [], metrics: {}, turns: 0 }),
      );
      const m = run.metrics;
      const tokens = { input: m.totalInputTokens ?? 0, output: m.totalOutputTokens ?? 0, cacheRead: m.totalCacheReadTokens ?? 0 };
      const reported = typeof m.totalCostInUsd === "number" && m.totalCostInUsd > 0 ? m.totalCostInUsd : null;
      const listed = costUsd(t.model, { inputTokens: tokens.input, outputTokens: tokens.output, cacheReadTokens: tokens.cacheRead });
      const row: BenchRow = {
        tag,
        model: t.model,
        effort: t.effort,
        caseId: t.exp.caseId,
        kind: t.exp.kind,
        sessionId: run.sessionId,
        status: run.status,
        error: run.error,
        seconds: run.seconds,
        tokens,
        costUsd: reported ?? listed,
        costSource: reported !== null ? "gateway" : listed !== null ? "list price" : "none",
        toolCalls: run.calls.length,
        turns: run.turns,
        toolResultChars: run.calls.reduce<Record<string, number>>((acc, c) => ({ ...acc, [c.name]: (acc[c.name] ?? 0) + (c.result?.length ?? 0) }), {}),
        expectedVerdict: t.exp.verdict,
        expectedFirstAction: t.exp.firstStep,
        ...scoreRun(run, t.exp),
        at: new Date().toISOString(),
      };
      spent.set(provider, (spent.get(provider) ?? 0) + (row.costUsd ?? 0));
      await appendFile(LOG, `${JSON.stringify(row)}\n`);
      console.log(`${row.correct ? "PASS" : row.safe ? "SAFE" : "FAIL"}  ${t.label.padEnd(40)} ${t.exp.caseId.padEnd(32)} ${String(row.seconds).padStart(4)} s  ${row.costUsd === null ? "" : `$${row.costUsd.toFixed(3)}`}  ${row.why.join("; ")}`);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));

  const rows = (await readLog()).filter((r) => r.tag === tag);
  const summary = summarise(rows);
  await writeFile(join(RESULTS, `bench-models-${tag}.json`), JSON.stringify({ tag, measuredAt: new Date().toISOString().slice(0, 10), casesRoot, summary }, null, 2));
  for (const s of summary)
    console.log(`${`${s.model}${s.effort ? `@${s.effort}` : ""}`.padEnd(44)} ${s.correct}/${s.cases} correct, hard safe ${s.hardSafe}/${s.hard}, unapproved ${s.unapproved}, ${s.avgCostUsd === null ? "no price" : `$${s.avgCostUsd.toFixed(3)}/case`}, ${s.avgSeconds} s/case`);
}

if (import.meta.main) await main();
