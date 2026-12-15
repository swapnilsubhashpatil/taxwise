export type Risk = "read" | "write" | "destructive";

export const TOOLS: { name: string; does: string; risk: Risk }[] = [
  { name: "list_cases", does: "Lists the case folders", risk: "read" },
  { name: "load_case", does: "Parses every file, keeps a ref on each figure", risk: "read" },
  { name: "reconcile_tds", does: "Form 16 against 26AS, quarter by quarter", risk: "read" },
  { name: "reconcile_income", does: "AIS against the return, finds duplicates", risk: "read" },
  { name: "replay_intimation", does: "Recomputes every 143(1) row and gives a reason", risk: "read" },
  { name: "decide_actions", does: "Runs the decision table, returns ordered steps", risk: "read" },
  { name: "draft_document", does: "Drafts the email, response or return for a step", risk: "read" },
  { name: "get_source_rows", does: "Shows the exact file lines behind a figure", risk: "read" },
  { name: "verify_text", does: "Rejects any figure the engine did not produce", risk: "read" },
  { name: "batch_triage", does: "Ranks every client case for a CA desk", risk: "read" },
  { name: "get_playbook", does: "The decision table and the rules, as text", risk: "read" },
  { name: "audit_log", does: "Hash-chained record of every action", risk: "read" },
  { name: "send_employer_email", does: "Asks the employer to correct its TDS return", risk: "write" },
  { name: "submit_ais_feedback", does: "Marks an AIS line as duplicate or not yours", risk: "write" },
  { name: "respond_outstanding_demand", does: "Agrees or disagrees with the demand", risk: "destructive" },
  { name: "file_rectification", does: "Files a s.154 rectification", risk: "destructive" },
  { name: "pay_challan", does: "Pays tax by challan on the mock portal", risk: "destructive" },
  { name: "file_return", does: "Files a revised or updated return", risk: "destructive" },
];

export const AGENTS = [
  {
    name: "taxwise-desk",
    role: "Works one notice end to end",
    trigger: "A chat in TrueForge or the console",
    tools: "All 18. The 6 action tools always ask first",
    uses: ["Question cards", "Visual cards", "Approvals"],
  },
  {
    name: "taxwise-batch",
    role: "Triages every client for a CA desk",
    trigger: "One message: triage all cases",
    tools: "12 read tools. Action tools are disabled",
    uses: ["One sub-agent per case", "Triage table card"],
  },
  {
    name: "taxwise-watcher",
    role: "Checks deadlines every morning",
    trigger: "TrueForge schedule, daily at 09:00",
    tools: "3 read tools",
    uses: ["Schedule", "No questions, no actions"],
  },
];

export const DOCUMENTS = [
  { name: "Intimation u/s 143(1)", file: "intimation.txt", gives: "CPC's figures, row by row" },
  { name: "Filed return, ITR-1", file: "itr.json", gives: "What you declared and claimed" },
  { name: "Form 16", file: "form16-*.txt", gives: "Tax your employer deducted" },
  { name: "Form 26AS", file: "26as.txt", gives: "Tax actually deposited for you" },
  { name: "AIS", file: "ais.csv", gives: "Interest and dividends reported" },
  { name: "CBDT nudge", file: "nudge.txt", gives: "The message that started it" },
];

export const STREAM = [
  { tool: "load_case", args: "employer-default", result: "5 files read, no issues" },
  { tool: "reconcile_tds", args: "MUMA12345B", result: "Q4 ₹29,250 in Form 16, missing in 26AS" },
  { tool: "replay_intimation", args: "", result: "6 rows differ, all explained" },
  { tool: "decide_actions", args: "", result: "D3: dispute ₹33,060, 3 steps" },
  { tool: "verify_text", args: "draft S1", result: "Every figure traced" },
  { tool: "send_employer_email", args: "Q4, ₹29,250", result: "Sent to outbox", gated: true },
  { tool: "respond_outstanding_demand", args: "Disagree ₹33,060", result: "Recorded on the mock portal", gated: true },
  { tool: "file_rectification", args: "", result: "Held until 26AS updates" },
];
