export type Verdict = "STOP" | "ASK_USER" | "NO_ACTION" | "PAY_DEMAND" | "DISPUTE_DEMAND" | "CORRECT_RETURN" | "AIS_FEEDBACK";

export interface Money {
  rupees: number;
  inr: string;
  refs: string[];
}

export interface CaseSummary {
  caseId: string;
  taxpayer: { name: string; pan: string; regime: string } | null;
  verdict: Verdict;
  headline: string;
  decisionRows: string[];
  demand: Money;
  atStake: string;
  nextDeadline: string | null;
  steps: number;
}

export interface Overview {
  cases: CaseSummary[];
  actions: number;
  integrity: { ok: boolean; brokenAt: number | null };
  agents: { desk: string; batch: string; watcher: string };
}

export interface LedgerEntry {
  seq: number;
  at: string;
  caseId: string;
  stepId: string;
  tool: string;
  args: Record<string, unknown>;
  acknowledgement: string;
  hash: string;
}

export interface Step {
  id: string;
  order: number;
  tool: string;
  args: Record<string, unknown>;
  why: string;
  decisionRow: string;
  deadline: string | null;
  blockedUntil: string | null;
  irreversible: boolean;
  refs: string[];
  done: LedgerEntry | null;
}

export interface Variance {
  row: string;
  filed: Money;
  cpc: Money;
  engine: Money;
  reasons: { code: string; label: string }[];
}

export interface IncomeRow {
  category: string;
  ais: Money;
  filed: Money;
  underReported: Money;
}

export interface Health {
  trueforge: boolean;
  mcp: boolean;
  model: string;
  trueforgeUrl: string;
  cases: number;
}

export interface CaseDetail extends Omit<CaseSummary, "steps"> {
  asOf: string;
  files: { name: string; text: string }[];
  issues: unknown[];
  reasons: { code: string; label: string; text: string }[];
  money: Record<string, Money>;
  notes: string[];
  questions: { key: string; text: string }[];
  stopReasons: string[];
  steps: Step[];
  variances: Variance[];
  income?: IncomeRow[];
  correction: { current: string | null; timeline: { label: string; from: string; until: string; total: number; current: boolean }[] } | null;
}

export type ToolStatus = "running" | "awaiting_approval" | "awaiting_answer" | "done" | "denied";

export interface UiToolCall {
  id: string;
  threadId: string;
  name: string;
  args: Record<string, unknown>;
  status: ToolStatus;
  result?: string;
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
  caseId: string | null;
  title: string;
  status: "starting" | "running" | "paused" | "done" | "error";
  error: string | null;
  rootThreadId: string | null;
  messages: { id: string; threadId: string; text: string }[];
  toolCalls: UiToolCall[];
  pending: UiPending[];
  subAgents: { threadId: string; title: string }[];
  metrics: { inputTokens: number; outputTokens: number; cacheReadTokens: number; seconds: number } | null;
  startedAt: number;
  trueforgeUrl: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  return body;
}

const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  health: () => request<Health>("/api/health"),
  overview: () => request<Overview>("/api/overview"),
  caseDetail: (id: string) => request<CaseDetail>(`/api/cases/${encodeURIComponent(id)}`),
  reset: () => post<{ ok: boolean }>("/api/reset"),
  sessions: () => request<UiSession[]>("/api/sessions"),
  startSession: (body: { caseId?: string; agent?: "desk" | "batch" }) => post<UiSession>("/api/sessions", body),
  approve: (id: string, toolCallId: string, allow: boolean, reason?: string) => post(`/api/sessions/${id}/approve`, { toolCallId, allow, reason }),
  answer: (id: string, toolCallId: string, content: string) => post(`/api/sessions/${id}/answer`, { toolCallId, content }),
  cancel: (id: string) => post(`/api/sessions/${id}/cancel`),
  streamUrl: (id: string) => `/api/sessions/${id}/stream`,
};
