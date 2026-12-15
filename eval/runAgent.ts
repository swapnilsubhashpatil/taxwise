import { mkdir, readFile, writeFile } from "node:fs/promises";
import { TrueForge } from "@truefoundry/trueforge-sdk";
import { AGENT_NAMES } from "../src/agent/agents.ts";
import { config } from "../src/config.ts";
import { runSession, type Policy } from "./agentRun.ts";

const cfg = config();
const [caseId = "employer-default", policy = "approve", ...promptWords] = process.argv.slice(2) as [string?, Policy?, ...string[]];
const prompt = promptWords.join(" ") || `Case ${caseId}: what should I do about this? Take the actions you recommend.`;
const budget = Number(process.env.TW_EVAL_TOKEN_BUDGET ?? 1_500_000);
const usagePath = ".data/eval-usage.json";

const usage = JSON.parse(await readFile(usagePath, "utf8").catch(() => '{"tokens":0,"runs":0}')) as { tokens: number; runs: number };
if (usage.tokens >= budget) {
  console.error(`Eval token budget used up (${usage.tokens} of ${budget}). Raise TW_EVAL_TOKEN_BUDGET to continue.`);
  process.exit(1);
}

await fetch(new URL("/admin/reset", `http://${cfg.mcpHost}:${cfg.mcpPort}`), { method: "POST", headers: { Authorization: `Bearer ${cfg.mcpToken}` } });

const tf = new TrueForge({ baseUrl: cfg.trueforgeUrl, timeoutInSeconds: 600, maxRetries: 0 });
const run = await runSession({ tf, agent: { name: process.env.TW_EVAL_AGENT ?? AGENT_NAMES.desk }, prompt, policy, title: `eval ${caseId} ${policy}`, answer: process.env.TW_EVAL_ANSWER });

const m = run.metrics;
const tokens = (m.totalInputTokens ?? 0) + (m.totalOutputTokens ?? 0);
usage.tokens += tokens;
usage.runs += 1;
await mkdir(".data/eval", { recursive: true });
await writeFile(usagePath, JSON.stringify(usage));

const report = {
  caseId,
  policy,
  sessionUrl: `${cfg.trueforgeUrl}/sessions/${run.sessionId}`,
  status: run.status,
  error: run.error,
  seconds: run.seconds,
  tokens: { input: m.totalInputTokens, output: m.totalOutputTokens, cacheRead: m.totalCacheReadTokens, total: tokens, cumulative: usage.tokens, budget },
  costUsd: m.totalCostInUsd ?? null,
  toolCalls: run.calls.map((c) => ({ name: c.name, gated: c.gated, decision: c.decision, args: c.gated ? c.args : undefined, result: c.gated ? c.result?.slice(0, 400) : undefined })),
  hasCard: run.finalText.includes("```openui"),
  finalText: run.finalText,
};
await writeFile(`.data/eval/${caseId}-${policy}-${Date.now()}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, finalText: `${run.finalText.slice(0, 1500)}${run.finalText.length > 1500 ? " ..." : ""}` }, null, 2));
