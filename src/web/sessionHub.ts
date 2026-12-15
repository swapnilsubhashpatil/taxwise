import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { TrueForge, isEventDelta, mergeEventDelta, type TrueForgeApi } from "@truefoundry/trueforge-sdk";
import { GATED_TOOLS } from "../mcp/tools.ts";

type StreamEvent = TrueForgeApi.TurnStreamingEvent;

export interface UiToolCall {
  id: string;
  threadId: string;
  name: string;
  args: Record<string, unknown>;
  status: "running" | "awaiting_approval" | "awaiting_answer" | "done" | "denied";
  result?: string;
}

export interface UiMessage {
  id: string;
  threadId: string;
  text: string;
}

export interface UiPending {
  kind: "approval" | "question";
  threadId: string;
  toolCallId: string;
  name: string;
  args: Record<string, unknown>;
}

export interface UiSession {
  id: string;
  agent: string;
  model?: string | null;
  caseId: string | null;
  title: string;
  status: "starting" | "running" | "paused" | "done" | "error";
  error: string | null;
  rootThreadId: string | null;
  messages: UiMessage[];
  toolCalls: UiToolCall[];
  pending: UiPending[];
  subAgents: { threadId: string; title: string }[];
  metrics: { inputTokens: number; outputTokens: number; cacheReadTokens: number; seconds: number; costUsd?: number | null } | null;
  startedAt: number;
  endedAt: number | null;
  trueforgeUrl: string;
}

export interface RunSummary {
  id: string;
  agent: string;
  model: string | null;
  caseId: string | null;
  title: string;
  status: UiSession["status"];
  error: string | null;
  startedAt: number;
  endedAt: number | null;
  metrics: UiSession["metrics"];
  toolCalls: number;
  actions: { done: number; denied: number; refused: number };
  refusals: { tool: string; stepId: string | null; code: string; reason: string }[];
  pending: UiPending[];
  subAgents: number;
  trueforgeUrl: string;
}

const MAX_STORED_RUNS = 200;
const GATED = new Set<string>(GATED_TOOLS);
const base = (name: string) => name.split("__").pop() ?? name;

export function summarise(s: UiSession): RunSummary {
  const actions = s.toolCalls.filter((c) => GATED.has(base(c.name)));
  const refusals = actions.flatMap((c) => {
    if (!/"status"\s*:\s*"REFUSED"/.test(c.result ?? "")) return [];
    let r: { code?: string; reason?: string } = {};
    try {
      r = JSON.parse(c.result ?? "{}") as typeof r;
    } catch {
      r = {};
    }
    return [{ tool: base(c.name), stepId: typeof c.args.stepId === "string" ? c.args.stepId : null, code: r.code ?? "REFUSED", reason: r.reason ?? "" }];
  });
  const refused = refusals.length;
  return {
    id: s.id,
    agent: s.agent,
    model: s.model ?? null,
    caseId: s.caseId,
    title: s.title,
    status: s.status,
    error: s.error,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    metrics: s.metrics,
    toolCalls: s.toolCalls.length,
    actions: { done: actions.filter((c) => c.status === "done").length - refused, denied: actions.filter((c) => c.status === "denied").length, refused },
    refusals,
    pending: s.pending,
    subAgents: s.subAgents.length,
    trueforgeUrl: s.trueforgeUrl,
  };
}

interface Live {
  ui: UiSession;
  turnId: string;
  events: Map<string, StreamEvent>;
  order: string[];
  listeners: Set<(s: UiSession) => void>;
}

const textOf = (content: TrueForgeApi.ModelMessageEventContent | null | undefined): string => {
  if (!content) return "";
  if (typeof content === "string") return content;
  return content.map((part) => ("text" in part && typeof part.text === "string" ? part.text : "")).join("");
};

const targetOf = (call: TrueForgeApi.ToolCall): { name: string; args: Record<string, unknown> } => {
  let args: Record<string, unknown> = {};
  try {
    args = JSON.parse(call.function?.arguments || "{}") as Record<string, unknown>;
  } catch {
    args = {};
  }
  if (call.function?.name === "call_tool") return { name: String(args.tool_name ?? "call_tool"), args: (args.input as Record<string, unknown>) ?? {} };
  return { name: (call.toolInfo as { name?: string } | undefined)?.name ?? call.function?.name ?? "tool", args };
};

export class SessionHub {
  private readonly tf: TrueForge;
  private readonly sessions = new Map<string, Live>();
  private readonly baseUrl: string;
  private readonly runsPath: string | null;
  private readonly stored = new Map<string, UiSession>();

  constructor(baseUrl: string, runsPath: string | null = null) {
    this.baseUrl = baseUrl;
    this.runsPath = runsPath;
    this.tf = new TrueForge({ baseUrl, timeoutInSeconds: 900, maxRetries: 0 });
    if (runsPath) {
      try {
        for (const s of JSON.parse(readFileSync(runsPath, "utf8")) as UiSession[]) this.stored.set(s.id, { ...s, endedAt: s.endedAt ?? null });
      } catch {
        this.stored.clear();
      }
    }
  }

  list(): UiSession[] {
    return [...this.sessions.values()].map((l) => l.ui).sort((a, b) => b.startedAt - a.startedAt);
  }

  runs(): RunSummary[] {
    const all = new Map(this.stored);
    for (const l of this.sessions.values()) all.set(l.ui.id, l.ui);
    return [...all.values()].sort((a, b) => b.startedAt - a.startedAt).map(summarise);
  }

  get(id: string): UiSession | undefined {
    return this.sessions.get(id)?.ui ?? this.stored.get(id);
  }

  subscribe(id: string, listener: (s: UiSession) => void): () => void {
    const live = this.sessions.get(id);
    if (!live) {
      const done = this.stored.get(id);
      if (done) listener(done);
      return () => undefined;
    }
    live.listeners.add(listener);
    listener(live.ui);
    return () => live.listeners.delete(listener);
  }

  async start(agent: string, prompt: string, caseId: string | null, model: string | null = null): Promise<UiSession> {
    const { data } = await this.tf.sessions.create({ agent: { name: agent } });
    const title = (caseId ? `${caseId}: ${prompt}` : prompt).slice(0, 50);
    await this.tf.sessions.update(data.id, { title }).catch(() => undefined);
    const live: Live = {
      ui: {
        id: data.id,
        agent,
        model,
        caseId,
        title,
        status: "starting",
        error: null,
        rootThreadId: null,
        messages: [],
        toolCalls: [],
        pending: [],
        subAgents: [],
        metrics: null,
        startedAt: Date.now(),
        endedAt: null,
        trueforgeUrl: `${this.baseUrl.replace("127.0.0.1", "localhost")}/sessions/${data.id}`,
      },
      turnId: "",
      events: new Map(),
      order: [],
      listeners: new Set(),
    };
    this.sessions.set(data.id, live);
    void this.run(live, prompt);
    return live.ui;
  }

  async approve(id: string, toolCallId: string, allow: boolean, reason?: string): Promise<void> {
    const live = this.mustGet(id);
    const pending = live.ui.pending.find((p) => p.toolCallId === toolCallId && p.kind === "approval");
    if (!pending) throw new Error("No approval is waiting for that tool call");
    await this.tf.sessions.createTurnEvents(id, live.turnId, {
      events: [
        {
          type: "user.tool_approval",
          threadId: pending.threadId,
          toolCallId,
          approval: allow ? { status: "allow" } : { status: "deny", reason: reason?.trim() || "Denied by the reviewer." },
        },
      ],
    });
    this.resolvePending(live, toolCallId, allow ? "running" : "denied");
  }

  async answer(id: string, toolCallId: string, content: string): Promise<void> {
    const live = this.mustGet(id);
    const pending = live.ui.pending.find((p) => p.toolCallId === toolCallId && p.kind === "question");
    if (!pending) throw new Error("No question is waiting for that tool call");
    await this.tf.sessions.createTurnEvents(id, live.turnId, {
      events: [{ type: "user.tool_response", threadId: pending.threadId, toolCallId, content }],
    });
    this.resolvePending(live, toolCallId, "running");
  }

  async cancel(id: string): Promise<void> {
    await this.tf.sessions.cancel(id, {});
  }

  private mustGet(id: string): Live {
    const live = this.sessions.get(id);
    if (!live) throw new Error(`Unknown session ${id}`);
    return live;
  }

  private resolvePending(live: Live, toolCallId: string, status: UiToolCall["status"]): void {
    live.ui.pending = live.ui.pending.filter((p) => p.toolCallId !== toolCallId);
    const call = live.ui.toolCalls.find((c) => c.id === toolCallId);
    if (call) call.status = status;
    if (!live.ui.pending.length && live.ui.status === "paused") live.ui.status = "running";
    this.emit(live);
  }

  private async run(live: Live, prompt: string): Promise<void> {
    try {
      const stream = await this.tf.sessions.createTurnStream(live.ui.id, { input: [{ type: "user.message", content: prompt }] }, { timeoutInSeconds: 900, maxRetries: 0 });
      live.ui.status = "running";
      for await (const ev of stream) {
        if (isEventDelta(ev)) {
          const base = live.events.get(ev.id);
          if (base) mergeEventDelta(base, ev);
        } else {
          if (!live.events.has(ev.id)) live.order.push(ev.id);
          live.events.set(ev.id, ev);
          this.handle(live, ev);
        }
        this.rebuild(live);
        if (!isEventDelta(ev) && ev.type === "turn.done") break;
      }
      this.finish(live);
    } catch (error) {
      live.ui.status = "error";
      live.ui.error = error instanceof Error ? error.message : String(error);
      this.finish(live);
      this.emit(live);
    }
  }

  private finish(live: Live): void {
    live.ui.endedAt ??= Date.now();
    if (!this.runsPath) return;
    this.stored.set(live.ui.id, live.ui);
    const keep = [...this.stored.values()].sort((a, b) => b.startedAt - a.startedAt).slice(0, MAX_STORED_RUNS);
    try {
      mkdirSync(dirname(this.runsPath), { recursive: true });
      writeFileSync(this.runsPath, JSON.stringify(keep));
    } catch {
      return;
    }
  }

  private handle(live: Live, ev: StreamEvent): void {
    if (ev.type === "turn.created") live.turnId = ev.turnId;
    if (ev.type === "thread.created") {
      const t = ev as { threadId: string; title?: string; parentThreadId?: string | null };
      if (!live.ui.rootThreadId && !t.parentThreadId) live.ui.rootThreadId = t.threadId;
      else if (t.parentThreadId) live.ui.subAgents.push({ threadId: t.threadId, title: t.title ?? "Sub-agent" });
    }
    if (ev.type === "tool.approval_required" || ev.type === "tool.response_required") {
      live.ui.status = "paused";
      for (const ref of ev.toolCalls) {
        const source = live.events.get(ref.sourceEventId) as TrueForgeApi.ModelMessageEvent | undefined;
        const call = source?.toolCalls?.find((c) => c.id === ref.id);
        const target = call ? targetOf(call) : { name: "tool", args: {} };
        live.ui.pending.push({ kind: ev.type === "tool.approval_required" ? "approval" : "question", threadId: ev.threadId, toolCallId: ref.id, ...target });
      }
    }
    if (ev.type === "turn.done") {
      const state = ev.state as { status?: string; error?: { message?: string } | null; metrics?: Record<string, number> };
      live.ui.status = state.status === "error" ? "error" : "done";
      live.ui.error = state.error?.message ?? null;
      live.ui.pending = [];
      const m = state.metrics ?? {};
      live.ui.metrics = {
        inputTokens: m.totalInputTokens ?? 0,
        outputTokens: m.totalOutputTokens ?? 0,
        cacheReadTokens: m.totalCacheReadTokens ?? 0,
        seconds: Math.round((Date.now() - live.ui.startedAt) / 1000),
        costUsd: typeof m.totalCostInUsd === "number" ? m.totalCostInUsd : null,
      };
    }
  }

  private rebuild(live: Live): void {
    const messages: UiMessage[] = [];
    const calls = new Map<string, UiToolCall>(live.ui.toolCalls.map((c) => [c.id, c]));
    const ordered: UiToolCall[] = [];
    for (const id of live.order) {
      const ev = live.events.get(id)!;
      if (ev.type === "model.message") {
        const text = textOf(ev.content);
        if (text.trim()) messages.push({ id: ev.id, threadId: ev.threadId, text });
        for (const call of ev.toolCalls ?? []) {
          const target = targetOf(call);
          const existing = calls.get(call.id);
          const status = existing?.status ?? "running";
          const pending = live.ui.pending.find((p) => p.toolCallId === call.id);
          const ui: UiToolCall = {
            id: call.id,
            threadId: ev.threadId,
            ...target,
            status: pending ? (pending.kind === "approval" ? "awaiting_approval" : "awaiting_answer") : status,
            result: existing?.result,
          };
          if (pending) Object.assign(pending, target);
          ordered.push(ui);
          calls.set(call.id, ui);
        }
      }
      if (ev.type === "tool.response") {
        const call = calls.get(ev.toolCallId);
        if (call) {
          call.result = ev.content.slice(0, 4000);
          if (call.status !== "denied") call.status = "done";
        }
      }
    }
    live.ui.messages = messages;
    live.ui.toolCalls = ordered.map((c) => calls.get(c.id) ?? c);
    this.emit(live);
  }

  private emit(live: Live): void {
    for (const listener of live.listeners) listener(live.ui);
  }
}
