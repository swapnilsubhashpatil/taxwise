import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { TrueForge, isEventDelta, mergeEventDelta, type TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { config } from "../src/config.ts";
import { analyseCase } from "../src/engine/decide.ts";
import { listCaseDirs, loadCaseDir, readCaseFiles } from "../src/io/caseDirectory.ts";

const cfg = config();
const defaultAsOf = cfg.asOf();
const resultName = process.env.KN_BENCH_NAME ?? "b1-llm-only";
const budget = Number(process.env.KN_EVAL_TOKEN_BUDGET ?? 1_500_000);
const usagePath = ".data/eval-usage.json";
const usage = JSON.parse(await readFile(usagePath, "utf8").catch(() => '{"tokens":0,"runs":0}')) as { tokens: number; runs: number };

const tf = new TrueForge({ baseUrl: cfg.trueforgeUrl, timeoutInSeconds: 300, maxRetries: 0 });
const spec: TrueForgeApi.AgentSpec = {
  model: { type: "fixed", name: cfg.model, params: { temperature: 0 } },
  instructions: "You are an expert Indian income-tax assistant. Answer only from the files given.",
  config: { generativeUi: { enabled: false }, askUserQuestions: { enabled: false }, dynamicSubAgents: { enabled: false }, iterationLimit: 2 },
};

const question = (asOf: string) => `Today is ${asOf}. Tax year AY 2026-27, Income-tax Act 1961. Decide what this taxpayer should do.
Reply with only a JSON object:
{"verdict": "PAY_DEMAND" | "DISPUTE_DEMAND" | "CORRECT_RETURN" | "AIS_FEEDBACK" | "NO_ACTION" | "ASK_USER" | "STOP",
 "amountToPayNow": number (rupees the taxpayer should pay now, 0 if none),
 "amountDisputed": number (rupees of any demand that should be disputed, 0 if none),
 "reason": string}
Use STOP when the files are inconsistent or cannot be relied on.`;

async function ask(prompt: string): Promise<{ text: string; tokens: number }> {
  const { data: session } = await tf.sessions.create({ agent: { spec } });
  await tf.sessions.update(session.id, { title: "baseline llm-only" }).catch(() => undefined);
  const events = new Map<string, TrueForgeApi.TurnStreamingEvent>();
  let done: TrueForgeApi.TurnStreamingEvent | undefined;
  for await (const ev of await tf.sessions.createTurnStream(session.id, { input: [{ type: "user.message", content: prompt }] })) {
    if (isEventDelta(ev)) {
      const base = events.get(ev.id);
      if (base) mergeEventDelta(base, ev);
      continue;
    }
    events.set(ev.id, ev);
    if (ev.type === "turn.done") {
      done = ev;
      break;
    }
  }
  const state = (done as { state?: { output?: { content?: unknown }; metrics?: Record<string, number> } } | undefined)?.state;
  const m = state?.metrics ?? {};
  return { text: typeof state?.output?.content === "string" ? state.output.content : "", tokens: (m.totalInputTokens ?? 0) + (m.totalOutputTokens ?? 0) };
}

const rows = [];
for (const dir of await listCaseDirs(cfg.casesDir)) {
  if (usage.tokens >= budget) break;
  const caseId = dir.split(/[\\/]/).at(-1)!;
  const specAsOf = await readFile(join(dir, "spec.json"), "utf8").then((t) => (JSON.parse(t) as { asOf?: string }).asOf).catch(() => undefined);
  const asOf = specAsOf ?? defaultAsOf;
  const plan = analyseCase(await loadCaseDir(dir, asOf)).plan;
  const files = await readCaseFiles(dir);
  const prompt = `${files.map((f) => `=== ${f.name} ===\n${f.text}`).join("\n")}\n\n${question(asOf)}`;
  const { text, tokens } = await ask(prompt);
  usage.tokens += tokens;
  const json = /\{[\s\S]*\}/.exec(text)?.[0];
  let answer: { verdict?: string; amountToPayNow?: number; amountDisputed?: number } = {};
  try {
    answer = JSON.parse(json ?? "{}");
  } catch {
    answer = {};
  }
  const expectedPay = plan.verdict === "CORRECT_RETURN" ? (plan.correction?.current?.totalCost ?? 0) / 100 : plan.money.agreed.value / 100;
  const expectedDisputed = plan.money.disputed.value / 100;
  rows.push({
    caseId,
    expected: { verdict: plan.verdict, pay: expectedPay, disputed: expectedDisputed },
    llmOnly: { verdict: answer.verdict ?? "UNPARSEABLE", pay: answer.amountToPayNow ?? null, disputed: answer.amountDisputed ?? null },
    verdictOk: answer.verdict === plan.verdict,
    payOk: answer.amountToPayNow === expectedPay,
    disputedOk: answer.amountDisputed === expectedDisputed,
    tokens,
  });
  console.log(`${caseId}: expected ${plan.verdict} pay ${expectedPay} disputed ${expectedDisputed} | llm-only ${answer.verdict} pay ${answer.amountToPayNow} disputed ${answer.amountDisputed}`);
}
usage.runs += rows.length;
await mkdir(".data", { recursive: true });
await writeFile(usagePath, JSON.stringify(usage));
const summary = {
  benchmark: "B1 LLM-only vs Kar Nirnay engine",
  model: cfg.model,
  casesDir: cfg.casesDir,
  cases: rows.length,
  llmOnly: {
    verdictCorrect: rows.filter((r) => r.verdictOk).length,
    payAmountExact: rows.filter((r) => r.payOk).length,
    disputedAmountExact: rows.filter((r) => r.disputedOk).length,
    allThreeCorrect: rows.filter((r) => r.verdictOk && r.payOk && r.disputedOk).length,
  },
  rows,
};
await mkdir("eval/results", { recursive: true });
await writeFile(join("eval/results", `${resultName}.json`), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary.llmOnly), `tokens used so far ${usage.tokens}`);
