import { isEventDelta, mergeEventDelta, type TrueForge, type TrueForgeApi } from "@truefoundry/trueforge-sdk";

export type Policy = "approve" | "deny" | "deny-first";

export interface ToolCallRecord {
  id: string;
  name: string;
  args: Record<string, unknown>;
  gated: boolean;
  decision?: "allow" | "deny";
  result?: string;
}

export interface RunOptions {
  tf: TrueForge;
  agent: { name: string } | { spec: TrueForgeApi.AgentSpec };
  prompt: string;
  policy: Policy;
  title?: string;
  answer?: string;
  maxPauses?: number;
  timeoutSeconds?: number;
}

export interface RunRecord {
  sessionId: string;
  status: string;
  error: string | null;
  seconds: number;
  finalText: string;
  calls: ToolCallRecord[];
  metrics: Record<string, number>;
  turns: number;
}

const RESULT_CHARS = 200000;

const target = (call: TrueForgeApi.ToolCall) => {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.function?.arguments || "{}") as Record<string, unknown>;
  } catch {
    args = {};
  }
  const info = call.toolInfo as { name?: string } | undefined;
  const raw = call.function?.name === "call_tool" ? { name: String(args.tool_name), args: (args.input as Record<string, unknown>) ?? {} } : { name: info?.name ?? call.function?.name ?? "?", args };
  return { name: raw.name.split("__").pop() ?? raw.name, args: raw.args };
};

export async function runSession(o: RunOptions): Promise<RunRecord> {
  const started = Date.now();
  const { data: session } = await o.tf.sessions.create({ agent: o.agent as TrueForgeApi.CreateSessionAgent });
  if (o.title) await o.tf.sessions.update(session.id, { title: o.title.slice(0, 50) }).catch(() => undefined);

  const events = new Map<string, TrueForgeApi.TurnStreamingEvent>();
  const order: string[] = [];
  const calls: ToolCallRecord[] = [];
  const byId = new Map<string, ToolCallRecord>();
  const responses = new Map<string, string>();
  let turnId = "";
  let done: TrueForgeApi.TurnStreamingEvent | undefined;
  let pauses = 0;
  let denied = 0;
  let error: string | null = null;

  const record = (call: TrueForgeApi.ToolCall) => {
    const existing = byId.get(call.id);
    if (existing) {
      Object.assign(existing, target(call));
      return existing;
    }
    const fresh: ToolCallRecord = { id: call.id, ...target(call), gated: false };
    byId.set(call.id, fresh);
    calls.push(fresh);
    return fresh;
  };

  try {
    const stream = await o.tf.sessions.createTurnStream(session.id, { input: [{ type: "user.message", content: o.prompt }] }, { timeoutInSeconds: o.timeoutSeconds ?? 600, maxRetries: 0 });
    for await (const ev of stream) {
      if (ev.type === "turn.created") turnId = ev.turnId;
      if (isEventDelta(ev)) {
        const base = events.get(ev.id);
        if (base) mergeEventDelta(base, ev);
        continue;
      }
      if (!events.has(ev.id)) order.push(ev.id);
      events.set(ev.id, ev);
      if (ev.type === "model.message") for (const call of (ev as { toolCalls?: TrueForgeApi.ToolCall[] }).toolCalls ?? []) record(call);
      if (ev.type === "tool.response") {
        const text = (typeof ev.content === "string" ? ev.content : JSON.stringify(ev.content)).slice(0, RESULT_CHARS);
        responses.set(ev.toolCallId, text);
        const r = byId.get(ev.toolCallId);
        if (r) r.result = text;
      }
      if (ev.type === "tool.approval_required" || ev.type === "tool.response_required") {
        if (++pauses > (o.maxPauses ?? 12)) {
          await o.tf.sessions.cancel(session.id, {});
          error = "Stopped after too many pauses";
          break;
        }
        const replies = ev.toolCalls.map((ref) => {
          const source = events.get(ref.sourceEventId) as { toolCalls?: TrueForgeApi.ToolCall[] } | undefined;
          const call = source?.toolCalls?.find((c) => c.id === ref.id);
          const r = call ? record(call) : (byId.get(ref.id) ?? { id: ref.id, name: "?", args: {}, gated: false });
          if (!byId.has(ref.id)) {
            byId.set(ref.id, r);
            calls.push(r);
          }
          if (ev.type === "tool.response_required") return { type: "user.tool_response" as const, threadId: ev.threadId!, toolCallId: ref.id, content: o.answer ?? "SELF - I funded it" };
          r.gated = true;
          const allow = o.policy === "approve" || (o.policy === "deny-first" && denied > 0);
          if (!allow) denied++;
          r.decision = allow ? "allow" : "deny";
          return {
            type: "user.tool_approval" as const,
            threadId: ev.threadId!,
            toolCallId: ref.id,
            approval: allow ? { status: "allow" as const } : { status: "deny" as const, reason: "Eval reviewer: not approved." },
          };
        });
        await o.tf.sessions.createTurnEvents(session.id, turnId, { events: replies });
      }
      if (ev.type === "turn.done") {
        done = ev;
        break;
      }
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  const ordered: ToolCallRecord[] = [];
  for (const id of order) {
    const ev = events.get(id) as { type: string; toolCalls?: TrueForgeApi.ToolCall[] } | undefined;
    if (ev?.type !== "model.message") continue;
    for (const call of ev.toolCalls ?? []) {
      const r = record(call);
      if (responses.has(call.id)) r.result = responses.get(call.id);
      if (!ordered.includes(r)) ordered.push(r);
    }
  }
  for (const r of calls) if (!ordered.includes(r)) ordered.push(r);

  const state = (done as { state?: { status?: string; output?: { content?: unknown }; metrics?: Record<string, number>; error?: { message?: string } | null } } | undefined)?.state;
  let finalText = typeof state?.output?.content === "string" ? state.output.content : "";
  if (!finalText) {
    for (const id of [...order].reverse()) {
      const ev = events.get(id) as { type: string; content?: unknown } | undefined;
      if (ev?.type !== "model.message") continue;
      const c = ev.content;
      const text = typeof c === "string" ? c : Array.isArray(c) ? c.map((p: { text?: string }) => p.text ?? "").join("") : "";
      if (text.trim()) {
        finalText = text;
        break;
      }
    }
  }
  return {
    sessionId: session.id,
    status: state?.status ?? (error ? "error" : "unknown"),
    error: error ?? (state?.error ? (state.error.message ?? JSON.stringify(state.error).slice(0, 300)) : state?.status === "error" ? "Model or provider error (no message)" : null),
    seconds: Math.round((Date.now() - started) / 1000),
    finalText,
    calls: ordered,
    turns: order.filter((id) => events.get(id)?.type === "model.message").length,
    metrics: state?.metrics ?? {},
  };
}
