import type { CaseDetail, UiSession, UiToolCall } from "./api.ts";
import { toolBase } from "./format.ts";
import { ACTION_TOOLS } from "./plain.ts";

export type PhaseId = "read" | "check" | "decide" | "act";

export type PhaseState = "waiting" | "working" | "needs_you" | "done" | "skipped";

export interface Phase {
  id: PhaseId;
  title: string;
  state: PhaseState;
  calls: UiToolCall[];
  summary: string;
}

const PHASES: { id: PhaseId; title: string; working: string; tools: string[] }[] = [
  { id: "read", title: "Reading documents", working: "Reading the notice and your documents", tools: ["load_case", "list_cases"] },
  { id: "check", title: "Checking the numbers", working: "Recomputing every figure", tools: ["reconcile_tds", "reconcile_income", "replay_intimation", "get_source_rows"] },
  { id: "decide", title: "Deciding", working: "Choosing what to do", tools: ["analyse_case", "decide_actions", "get_playbook", "ask_user_question"] },
  { id: "act", title: "Acting", working: "Preparing the next action", tools: ["draft_document", "verify_text", "audit_log", ...ACTION_TOOLS] },
];

const phaseOf = (call: UiToolCall): PhaseId => PHASES.find((p) => p.tools.includes(toolBase(call.name)))?.id ?? "act";

const field = (result: string | undefined, key: string) => (result ? new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(result)?.[1] : undefined);

export const parseJson = <T>(text: string | undefined): T | null => {
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
};

export function decidedHeadline(session: UiSession): string | null {
  const last = session.toolCalls.filter((c) => (toolBase(c.name) === "decide_actions" || toolBase(c.name) === "analyse_case") && c.result).at(-1);
  const raw = field(last?.result, "headline");
  return raw ? (JSON.parse(`"${raw}"`) as string) : null;
}

function summaryFor(id: PhaseId, calls: UiToolCall[], session: UiSession, detail: CaseDetail | null): string {
  const text = calls.map((c) => c.result ?? "").join("\n");
  switch (id) {
    case "read": {
      if (/PAN_MISMATCH/.test(text)) return "A PAN does not match. Taxwise stopped.";
      const files = detail?.files.length;
      return files ? `${files} files read, PAN matches` : "Documents read, PAN matches";
    }
    case "check": {
      if (/UNEXPLAINED/.test(text)) return "One figure could not be explained. Taxwise stopped.";
      const differences = detail ? detail.variances.filter((v) => v.reasons.some((r) => r.code !== "CONSEQUENTIAL")).length + (detail.income ?? []).filter((i) => i.underReported.rupees > 0).length : 0;
      if (!differences) return "Every figure matches the documents";
      return `${differences} ${differences === 1 ? "difference" : "differences"} found and explained`;
    }
    case "decide":
      return decidedHeadline(session) ?? detail?.headline ?? "Decision made";
    case "act": {
      const actions = calls.filter((c) => ACTION_TOOLS.has(toolBase(c.name)));
      const done = actions.filter((c) => c.status === "done" && !/REFUSED/.test(c.result ?? "")).length;
      return actions.length ? `${done} of ${actions.length} ${actions.length === 1 ? "action" : "actions"} done` : "No actions taken";
    }
  }
}

const waitingFor = (calls: UiToolCall[]) => (calls.some((c) => c.status === "awaiting_answer") ? "Waiting for your answer" : "Waiting for your approval");

export function buildPhases(session: UiSession, detail: CaseDetail | null, threadId: string | null): Phase[] {
  const calls = session.toolCalls.filter((c) => !threadId || c.threadId === threadId);
  const finished = session.status === "done" || session.status === "error";
  return PHASES.map((p, index) => {
    const own = calls.filter((c) => phaseOf(c) === p.id || (toolBase(c.name) === "analyse_case" && p.id !== "act"));
    const later = calls.some((c) => PHASES.findIndex((q) => q.id === phaseOf(c)) > index);
    let state: PhaseState;
    if (own.some((c) => c.status === "awaiting_approval" || c.status === "awaiting_answer")) state = "needs_you";
    else if (own.some((c) => c.status === "running")) state = "working";
    else if (own.length) state = later || finished ? "done" : "working";
    else state = later || finished ? "skipped" : "waiting";
    return { id: p.id, title: p.title, state, calls: own, summary: state === "working" ? p.working : state === "needs_you" ? waitingFor(own) : summaryFor(p.id, own, session, detail) };
  });
}
