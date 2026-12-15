export type Verdict = "STOP" | "ASK_USER" | "NO_ACTION" | "PAY_DEMAND" | "DISPUTE_DEMAND" | "CORRECT_RETURN" | "AIS_FEEDBACK" | "FIX_BEFORE_FILING" | "READY_TO_FILE";

export interface Money {
  rupees: number;
  inr: string;
  refs: string[];
}

export type CaseSource = "sample" | "uploaded";

export interface CaseSummary {
  caseId: string;
  source: CaseSource;
  title: string | null;
  lastRun: { id: string; status: UiSession["status"]; startedAt: number } | null;
  atStakeRupees: number;
  files: number;
  stopReasons: string[];
  taxpayer: { name: string; pan: string; regime: string } | null;
  stage?: "DRAFT" | "FILED" | null;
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
  uploads: boolean;
}

export interface LedgerEntry {
  seq: number;
  at: string;
  caseId: string;
  stepId: string;
  tool: string;
  args: Record<string, unknown>;
  acknowledgement: string;
  prevHash: string;
  hash: string;
}

export interface Ledger {
  integrity: { ok: boolean; brokenAt: number | null };
  entries: LedgerEntry[];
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

export interface CaseDocument {
  name: string;
  originalName: string;
  addedAt: string | null;
  replaced: number;
  sha256: string | null;
}

export interface Issue {
  code: string;
  severity: "stop" | "warn";
  message: string;
}

export interface CaseDetail extends Omit<CaseSummary, "steps" | "files"> {
  asOf: string;
  files: { name: string; text: string }[];
  documents: CaseDocument[];
  issues: Issue[];
  reasons: { code: string; label: string; text: string }[];
  money: Record<string, Money>;
  notes: string[];
  questions: { key: string; text: string }[];
  stopReasons: string[];
  steps: Step[];
  variances: Variance[];
  income?: IncomeRow[];
  preFiling?: {
    section: string;
    deadline: string;
    fixes: { code: string; label: string; text: string; what: string; drafted: Money; corrected: Money }[];
    ifFiledAsIs: { demand: Money; refund: Money; refundDrafted: Money };
    toPay: Money;
    refund: Money;
    atRisk: Money;
  } | null;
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
  endedAt: number | null;
  trueforgeUrl: string;
}

export type AgentKey = "desk" | "batch" | "watcher";

export interface RunSummary {
  id: string;
  agent: string;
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
  costUsd: number | null;
}

export interface Runs {
  model: string;
  pricesAsOf: string;
  runs: RunSummary[];
}

export type DocKind = "itr" | "form26as" | "form16" | "intimation" | "ais" | "nudge" | "answers" | "spec";

export interface UploadFile {
  name: string;
  text: string;
  kind?: DocKind;
}

export interface IntakeCheck {
  taxpayer: { name: string; pan: string } | null;
  verdict: Verdict;
  headline: string;
  demand: Money;
  issues: Issue[];
  ready: boolean;
}

export interface IntakePreview {
  caseId: string;
  fromSpec: boolean;
  files: { originalName: string; name: string; kind: DocKind; label: string; bytes: number; lines: number }[];
  unknown: string[];
  duplicates: string[];
  check: IntakeCheck;
}

export interface LibraryCase {
  id: string;
  name: string | null;
  what: string | null;
  kind: "normal" | "hard";
  onDesk: boolean;
}

export interface AgentInfo {
  name: string;
  key: AgentKey;
  description: string;
  canAct: boolean;
  approvalTools: string[];
  disabledTools: string[];
  enabledTools: string[] | null;
  subAgents: boolean;
  askUser: boolean;
  iterationLimit: number | null;
}

export interface Agents {
  model: string;
  price: { input: number; output: number; cacheRead: number } | null;
  pricesAsOf: string;
  schedule: { name: string; cron: string | null; timezone: string | null; status: string | null; found: boolean };
  agents: AgentInfo[];
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `${res.status} ${res.statusText}`);
  return body;
}

const post = <T>(path: string, body: unknown = {}) =>
  request<T>(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

const del = <T>(path: string) => request<T>(path, { method: "DELETE" });

const enc = encodeURIComponent;

export const api = {
  health: () => request<Health>("/api/health"),
  overview: () => request<Overview>("/api/overview"),
  caseDetail: (id: string) => request<CaseDetail>(`/api/cases/${encodeURIComponent(id)}`),
  ledger: () => request<Ledger>("/api/ledger"),
  reset: () => post<{ ok: boolean }>("/api/reset"),
  sessions: () => request<UiSession[]>("/api/sessions"),
  session: (id: string) => request<UiSession>(`/api/sessions/${enc(id)}`),
  runs: () => request<Runs>("/api/runs"),
  agents: () => request<Agents>("/api/agents"),
  startSession: (body: { caseId?: string; agent?: AgentKey }) => post<UiSession>("/api/sessions", body),
  preview: (files: UploadFile[]) => post<IntakePreview>("/api/intake/preview", { files }),
  createCase: (body: { caseId?: string; title?: string; files: UploadFile[] }) => post<{ caseId: string; check: IntakeCheck }>("/api/cases", body),
  putFiles: (caseId: string, files: UploadFile[]) => post<{ ok: boolean; files: { originalName: string; name: string; kind: DocKind }[]; unknown: string[] }>(`/api/cases/${enc(caseId)}/files`, { files }),
  removeFile: (caseId: string, name: string) => del<{ ok: boolean }>(`/api/cases/${enc(caseId)}/files/${enc(name)}`),
  deleteCase: (caseId: string) => del<{ ok: boolean }>(`/api/cases/${enc(caseId)}`),
  library: () => request<LibraryCase[]>("/api/library"),
  importCase: (id: string) => post<{ caseId: string }>(`/api/library/${enc(id)}/import`),
  approve: (id: string, toolCallId: string, allow: boolean, reason?: string) => post(`/api/sessions/${id}/approve`, { toolCallId, allow, reason }),
  answer: (id: string, toolCallId: string, content: string) => post(`/api/sessions/${id}/answer`, { toolCallId, content }),
  cancel: (id: string) => post(`/api/sessions/${id}/cancel`),
  streamUrl: (id: string) => `/api/sessions/${id}/stream`,
};
