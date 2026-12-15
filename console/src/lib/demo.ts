import type { ToolStatus, UiSession, UiToolCall } from "./api.ts";

export type DemoStage = "working" | "approval" | "question" | "result" | "triage";

export const DEMO_STAGES: DemoStage[] = ["working", "approval", "question", "result", "triage"];

export const demoStage = (): DemoStage | null => {
  const value = new URLSearchParams(location.search).get("demo");
  return DEMO_STAGES.find((s) => s === value) ?? null;
};

const ROOT = "t-root";

const call = (id: string, name: string, args: Record<string, unknown>, status: ToolStatus, result?: unknown, threadId = ROOT): UiToolCall => ({
  id,
  threadId,
  name: `taxwise__${name}`,
  args,
  status,
  result: result === undefined ? undefined : JSON.stringify(result),
});

const HEADLINE = "Don't pay ₹33,060 of the ₹33,060 demand: it comes from TDS credit that should be yours.";

const reading = (caseId: string) => [
  call("c1", "load_case", { caseId }, "done", { caseId, files: ["26as.txt", "ais.csv", "form16-acme.txt", "intimation.txt", "itr.json"], issues: [] }),
  call("c2", "reconcile_tds", { caseId }, "done", { byTan: [{ tan: "MUMA12345B", reason: "TDS_NOT_IN_26AS_DEDUCTOR_DEFAULT" }] }),
  call("c3", "reconcile_income", { caseId }, "done", { items: [] }),
  call("c4", "replay_intimation", { caseId }, "done", { unexplained: 0 }),
];

const decided = (caseId: string) => call("c5", "decide_actions", { caseId }, "done", { verdict: "DISPUTE_DEMAND", headline: HEADLINE });

const draft = (caseId: string) =>
  call("c6", "draft_document", { caseId, stepId: "S1" }, "done", {
    stepId: "S1",
    title: "TDS correction request for Q4, AY 2026-27",
    to: "HR / Payroll, Acme Analytics Pvt Ltd (TAN MUMA12345B)",
    body: "Dear Payroll team,\n\nMy Form 16 Part A from Acme Analytics Pvt Ltd shows tax of ₹29,250 deducted from my salary for Q4 of FY 2025-26.\nThis credit is missing from my Form 26AS, so CPC has raised a demand on me under s.143(1).\n\nPlease deposit the tax if it is pending and file a correction statement (Form 24Q) for Q4.\n\nRegards,\nPriya Sharma",
  });

const email = { stepId: "S1", tan: "MUMA12345B", deductor: "Acme Analytics Pvt Ltd", quarters: "Q4", amount: 29250 };
const demand = { stepId: "S2", demandId: "2026DM0004471", choice: "DISAGREE", disputedAmount: 33060, agreedAmount: 0 };

const ANSWER = [
  "**Don't pay the ₹33,060 demand.** Form 16 shows ₹1,17,000 deducted, but Form 26AS credits only ₹87,750: Acme Analytics did not deposit the Q4 TDS of ₹29,250.",
  "",
  "Done:",
  "- Asked Acme Analytics Pvt Ltd to file a TDS correction for Q4 (`TW-SEND-4F1A09C2B7`).",
  "- Disagreed with the demand on the portal (`TW-RESP-91C0DE44A1`).",
  "",
  "Waiting: the rectification, until Form 26AS shows the corrected TDS.",
  "",
  "```openui",
  "<DecisionCard verdict=\"DISPUTE_DEMAND\" />",
  "```",
  "",
  "Synthetic case on a mock portal. Not tax advice.",
].join("\n");

const base = (caseId: string | null, agent: string): UiSession => ({
  id: "demo",
  agent,
  caseId,
  title: "Demo run",
  status: "running",
  error: null,
  rootThreadId: ROOT,
  messages: [],
  toolCalls: [],
  pending: [],
  subAgents: [],
  metrics: null,
  startedAt: Date.now() - 14_000,
  endedAt: null,
  trueforgeUrl: "http://localhost:8790",
});

export function demoSession(stage: DemoStage, caseId: string | null): UiSession {
  const id = caseId ?? "employer-default";
  switch (stage) {
    case "working":
      return { ...base(id, "taxwise-desk"), toolCalls: [...reading(id), call("c5", "decide_actions", { caseId: id }, "running")] };
    case "approval":
      return {
        ...base(id, "taxwise-desk"),
        status: "paused",
        toolCalls: [...reading(id), decided(id), draft(id), call("c7", "send_employer_email", { caseId: id, ...email }, "awaiting_approval")],
        pending: [{ kind: "approval", threadId: ROOT, toolCallId: "c7", name: "taxwise__send_employer_email", args: { caseId: id, ...email } }],
      };
    case "question": {
      const args = { question: "The ₹1,80,000 FD interest in AIS is from a joint account with Deccan Bank. Who funded the deposit?", options: ["SELF - I funded it (Recommended)", "OTHER - the other holder funded it"] };
      return {
        ...base(id, "taxwise-desk"),
        status: "paused",
        toolCalls: [...reading(id), call("c5", "ask_user_question", args, "awaiting_answer")],
        pending: [{ kind: "question", threadId: ROOT, toolCallId: "c5", name: "ask_user_question", args }],
      };
    }
    case "result":
      return {
        ...base(id, "taxwise-desk"),
        status: "done",
        startedAt: Date.now() - 31_000,
        toolCalls: [
          ...reading(id),
          decided(id),
          draft(id),
          call("c7", "send_employer_email", { caseId: id, ...email }, "done", { status: "DONE", acknowledgement: "TW-SEND-4F1A09C2B7", step: "S1", recordedAt: "2026-12-15T10:42:10.000Z" }),
          call("c8", "respond_outstanding_demand", { caseId: id, ...demand }, "done", { status: "DONE", acknowledgement: "TW-RESP-91C0DE44A1", step: "S2", recordedAt: "2026-12-15T10:42:24.000Z" }),
          call("c9", "verify_text", { caseId: id }, "done", { ok: true, unknown: [] }),
        ],
        messages: [{ id: "m1", threadId: ROOT, text: ANSWER }],
        metrics: { inputTokens: 140_220, outputTokens: 2_310, cacheReadTokens: 121_800, seconds: 31 },
      };
    case "triage":
      return {
        ...base(null, "taxwise-batch"),
        toolCalls: [call("b1", "batch_triage", {}, "done", { cases: 6 })],
        subAgents: [
          { threadId: "s1", title: "employer-default" },
          { threadId: "s2", title: "cpc-short-credit" },
          { threadId: "s3", title: "joint-fd" },
        ],
        messages: [
          { id: "m1", threadId: "s1", text: "Employer did not deposit Q4 TDS of ₹29,250. Dispute the ₹33,060 demand and email Acme Analytics by 25 Dec." },
          { id: "m2", threadId: "s2", text: "CPC allowed ₹57,000 less TDS than Form 26AS shows. Disagree with the ₹24,410 demand and ask for rectification." },
        ],
      };
  }
}

export function nextDemoStage(stage: DemoStage): DemoStage {
  return stage === "working" ? "approval" : "result";
}
