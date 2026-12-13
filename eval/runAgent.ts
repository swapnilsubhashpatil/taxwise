import { mkdir, readFile, writeFile } from "node:fs/promises";
import { TrueForge, isEventDelta, mergeEventDelta, type TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { AGENT_NAMES } from "../src/agent/agents.ts";
import { config } from "../src/config.ts";

type Policy = "approve" | "deny" | "deny-first";

interface ToolCallRecord {
  name: string;
  args: Record<string, unknown>;
  gated: boolean;
  decision?: "allow" | "deny";
  result?: string;
}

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
const { data: session } = await tf.sessions.create({ agent: { name: process.env.TW_EVAL_AGENT ?? AGENT_NAMES.desk } });
await tf.sessions.update(session.id, { title: `eval ${caseId} ${policy}`.slice(0, 50) }).catch(() => undefined);

const messages = new Map<string, TrueForgeApi.TurnStreamingEvent>();
const calls: ToolCallRecord[] = [];
const byCallId = new Map<string, ToolCallRecord>();
let turnId = "";
let done: TrueForgeApi.TurnStreamingEvent | undefined;
let pauses = 0;
let denied = 0;
const started = Date.now();

const target = (call: TrueForgeApi.ToolCall) => {
  const args = JSON.parse(call.function?.arguments || "{}") as Record<string, unknown>;
  const info = call.toolInfo as { name?: string } | undefined;
  return call.function?.name === "call_tool" ? { name: String(args.tool_name), args: (args.input as Record<string, unknown>) ?? {} } : { name: info?.name ?? call.function?.name ?? "?", args };
};

const stream = await tf.sessions.createTurnStream(session.id, { input: [{ type: "user.message", content: prompt }] }, { timeoutInSeconds: 600, maxRetries: 0 });
for await (const ev of stream) {
  if (ev.type === "turn.created") turnId = ev.turnId;
  if (isEventDelta(ev)) {
    const base = messages.get(ev.id);
    if (base) mergeEventDelta(base, ev);
    continue;
  }
  messages.set(ev.id, ev);
  if (ev.type === "tool.response") {
    const record = byCallId.get(ev.toolCallId);
    if (record) record.result = typeof ev.content === "string" ? ev.content.slice(0, 400) : JSON.stringify(ev.content).slice(0, 400);
  }
  if (ev.type === "model.message") {
    for (const call of (ev as { toolCalls?: TrueForgeApi.ToolCall[] }).toolCalls ?? []) {
      if (byCallId.has(call.id)) continue;
      const record: ToolCallRecord = { ...target(call), gated: false };
      byCallId.set(call.id, record);
      calls.push(record);
    }
  }
  if (ev.type === "tool.approval_required" || ev.type === "tool.response_required") {
    if (++pauses > 12) {
      await tf.sessions.cancel(session.id, {});
      break;
    }
    const events = ev.toolCalls.map((ref) => {
      const source = messages.get(ref.sourceEventId) as { toolCalls?: TrueForgeApi.ToolCall[] } | undefined;
      const call = source?.toolCalls?.find((c) => c.id === ref.id);
      const record = byCallId.get(ref.id) ?? (call ? { ...target(call), gated: false } : { name: "?", args: {}, gated: false });
      if (!byCallId.has(ref.id)) {
        byCallId.set(ref.id, record);
        calls.push(record);
      }
      if (ev.type === "tool.response_required") {
        return { type: "user.tool_response" as const, threadId: ev.threadId!, toolCallId: ref.id, content: process.env.TW_EVAL_ANSWER ?? "SELF - I funded it" };
      }
      record.gated = true;
      const allow = policy === "approve" || (policy === "deny-first" && denied > 0);
      if (!allow) denied++;
      record.decision = allow ? "allow" : "deny";
      return {
        type: "user.tool_approval" as const,
        threadId: ev.threadId!,
        toolCallId: ref.id,
        approval: allow ? { status: "allow" as const } : { status: "deny" as const, reason: "Eval reviewer: not approved." },
      };
    });
    await tf.sessions.createTurnEvents(session.id, turnId, { events });
  }
  if (ev.type === "turn.done") {
    done = ev;
    break;
  }
}

for (const ev of messages.values()) {
  if (ev.type !== "model.message") continue;
  for (const call of (ev as { toolCalls?: TrueForgeApi.ToolCall[] }).toolCalls ?? []) {
    const record = byCallId.get(call.id);
    if (record) Object.assign(record, { ...target(call), gated: record.gated, decision: record.decision, result: record.result });
    else {
      const fresh: ToolCallRecord = { ...target(call), gated: false };
      byCallId.set(call.id, fresh);
      calls.push(fresh);
    }
  }
}

const state = (done as { state?: { status?: string; output?: { content?: unknown }; metrics?: Record<string, number> } } | undefined)?.state;
const finalText = typeof state?.output?.content === "string" ? state.output.content : "";
const metrics = state?.metrics ?? {};
const tokens = (metrics.totalInputTokens ?? 0) + (metrics.totalOutputTokens ?? 0);
usage.tokens += tokens;
usage.runs += 1;
await mkdir(".data/eval", { recursive: true });
await writeFile(usagePath, JSON.stringify(usage));

const report = {
  caseId,
  policy,
  sessionUrl: `${cfg.trueforgeUrl}/sessions/${session.id}`,
  status: state?.status ?? "unknown",
  seconds: Math.round((Date.now() - started) / 1000),
  tokens: { input: metrics.totalInputTokens, output: metrics.totalOutputTokens, cacheRead: metrics.totalCacheReadTokens, total: tokens, cumulative: usage.tokens, budget },
  toolCalls: calls.map((c) => ({ name: c.name, gated: c.gated, decision: c.decision, args: c.gated ? c.args : undefined, result: c.gated ? c.result : undefined })),
  hasCard: finalText.includes("```openui"),
  finalText,
};
await writeFile(`.data/eval/${caseId}-${policy}-${Date.now()}.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, finalText: `${finalText.slice(0, 1500)}${finalText.length > 1500 ? " ..." : ""}` }, null, 2));
