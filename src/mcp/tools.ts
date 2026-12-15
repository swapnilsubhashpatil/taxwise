import { z, type ZodRawShape } from "zod";
import { formatInr } from "../domain/money.ts";
import type { Figure } from "../domain/refs.ts";
import { argsInRupees, type ActionTool, type Analysis } from "../engine/decide.ts";
import { REASON_TEXT } from "../engine/reasonCodes.ts";
import { SECTION_MAP_2025 } from "../engine/rules/ay2026-27.ts";
import { maskPan } from "../parsers/assembleCase.ts";
import { resolveRef } from "../drafts/sourceRows.ts";
import { draftForStep } from "../drafts/templates.ts";
import { verifyText } from "../drafts/verifyText.ts";
import { decisionCard, triageCard } from "./cards.ts";
import type { Desk } from "./desk.ts";
import { PLAYBOOK } from "./playbook.ts";

export interface ToolDefinition {
  name: string;
  title: string;
  description: string;
  inputSchema: ZodRawShape;
  annotations: { readOnlyHint: boolean; destructiveHint?: boolean; idempotentHint?: boolean };
  run(args: Record<string, unknown>): Promise<unknown>;
}

const caseId = z.string().describe("Case folder name, e.g. employer-default (from list_cases)");
const stepId = z.string().describe("Step id from decide_actions, e.g. S2");
const rupeesArg = (what: string) => z.number().describe(`${what} in rupees, exactly as given in the plan step`);

const money = (f: Figure) => ({ rupees: f.value / 100, inr: formatInr(f.value), refs: f.refs });

function planView(analysis: Analysis) {
  const p = analysis.plan;
  return {
    verdict: p.verdict,
    headline: p.headline,
    decisionRows: p.decisionRows,
    reasons: p.reasons.map((r) => ({ code: r, text: REASON_TEXT[r] })),
    money: Object.fromEntries(Object.entries(p.money).map(([k, v]) => [k, money(v)])),
    steps: p.steps.map((s) => ({ ...s, args: argsInRupees(s.args), tool: s.tool })),
    questions: p.questions,
    stopReasons: p.stopReasons,
    notes: p.notes,
    preFiling: p.preFiling && {
      section: p.preFiling.section,
      deadline: p.preFiling.deadline,
      fixes: p.preFiling.fixes.map((f) => ({ code: f.code, text: REASON_TEXT[f.code], what: f.what, drafted: money(f.drafted), corrected: money(f.corrected) })),
      ifFiledAsIs: { demand: money(p.preFiling.ifFiledAsIs.demand), refund: money(p.preFiling.ifFiledAsIs.refund), refundDrafted: money(p.preFiling.ifFiledAsIs.refundDrafted) },
      corrected: Object.fromEntries(Object.entries(p.preFiling.corrected).map(([k, v]) => [k, money(v)])),
      demandAfterFilingUntil26asFixed: money(p.preFiling.tdsAtRisk),
    },
    correction: p.correction && {
      route: p.correction.route,
      current: p.correction.current && { ...p.correction.current, totalCost: p.correction.current.totalCost / 100, extraCharge: p.correction.current.extraCharge / 100 },
      timeline: p.correction.timeline.map((o) => ({ label: o.label, from: o.from, until: o.until, totalCostRupees: o.totalCost / 100 })),
    },
  };
}

function actionTool(
  desk: Desk,
  name: ActionTool,
  title: string,
  description: string,
  extra: ZodRawShape,
  destructive: boolean,
): ToolDefinition {
  return {
    name,
    title,
    description: `${description} Mock portal: nothing real is filed or paid. Arguments must equal the plan step from decide_actions; the server refuses anything else. TrueForge asks the human to approve this call; never ask for approval in text, just call the tool.`,
    inputSchema: { caseId, stepId, ...extra },
    annotations: { readOnlyHint: false, destructiveHint: destructive, idempotentHint: true },
    async run(args) {
      const { caseId: id, stepId: sid, ...rest } = args as { caseId: string; stepId: string };
      const result = await desk.execute(name, id, sid, rest);
      if (!result.ok) return { status: "REFUSED", code: result.code, reason: result.message };
      return { status: "DONE", acknowledgement: result.entry.acknowledgement, step: sid, recordedAt: result.entry.at, ledgerSeq: result.entry.seq };
    },
  };
}

export function buildTools(desk: Desk): ToolDefinition[] {
  const read = { readOnlyHint: true } as const;
  return [
    {
      name: "list_cases",
      title: "List cases",
      description: "List the case folders available on this desk.",
      inputSchema: {},
      annotations: read,
      run: async () => ({ cases: await desk.listCases() }),
    },
    {
      name: "load_case",
      title: "Load a case",
      description: "Read every file in a case (ITR JSON, Form 26AS, AIS, Form 16, 143(1) intimation, nudge). Returns a summary and any issues. `stage` is DRAFT when the return has not been filed yet (pre-filing check) and FILED otherwise. A 'stop' issue means no decision can be made.",
      inputSchema: { caseId },
      annotations: read,
      async run(args) {
        const { model, files } = await desk.load(String(args.caseId));
        return {
          caseId: model.caseId,
          asOf: model.asOf,
          stage: model.filed?.stage ?? null,
          files: files.map((f) => f.name),
          taxpayer: model.filed && { pan: maskPan(model.filed.pan), name: model.filed.name, regime: model.filed.regime, section: model.filed.section, employers: model.filed.employers.map((e) => ({ tan: e.tan, name: e.name, gross: money(e.grossSalary), tdsClaimed: money(e.tdsClaimed) })) },
          intimation: model.intimation && { filedOn: model.intimation.filedOn, issuedOn: model.intimation.issuedOn, demandId: model.intimation.demandId, amountPayable: model.intimation.rows.amountPayable && money(model.intimation.rows.amountPayable.cpc), refund: model.intimation.rows.refund && money(model.intimation.rows.refund.cpc) },
          nudge: model.nudge && { category: model.nudge.category },
          aisItems: model.ais.length,
          issues: model.issues,
        };
      },
    },
    {
      name: "analyse_case",
      title: "Analyse a case in one call",
      description:
        "Read every file, reconcile TDS and AIS income, replay the 143(1) intimation and decide the actions, in one call. Returns the issues, the findings with source refs, the verdict, the ordered steps with deadlines and money, any questions, and a ready `card`. Records the plan that action tools are checked against. Pass answers from ask_user_question as {\"ais:row3\": \"SELF\" | \"OTHER\"}. Use the single-purpose tools only to drill into a figure.",
      inputSchema: { caseId, answers: z.record(z.string(), z.string()).optional().describe("Human answers to questions from an earlier call") },
      annotations: read,
      async run(args) {
        const { analysis, model, files } = await desk.decide(String(args.caseId), (args.answers as Record<string, string>) ?? {});
        const reasonText = (code: keyof typeof REASON_TEXT) => REASON_TEXT[code];
        return {
          caseId: model.caseId,
          asOf: model.asOf,
          stage: model.filed?.stage ?? null,
          files: files.map((f) => f.name),
          taxpayer: model.filed && { pan: maskPan(model.filed.pan), name: model.filed.name, regime: model.filed.regime },
          issues: model.issues.map((i) => ({ code: i.code, severity: i.severity, message: i.message, refs: i.refs })),
          tds: analysis.tds.byTan
            .filter((t) => t.shortfall.value !== 0 || t.missingQuarters.length)
            .map((t) => ({ tan: t.tan, name: t.name, claimed: money(t.claimed), creditable26as: money(t.creditable26as), shortfall: money(t.shortfall), missingQuarters: t.missingQuarters.map((q) => `Q${q}`), reason: reasonText(t.reason) })),
          income: analysis.income.findings.map((f) => ({ ref: f.item.ref, infoCode: f.item.infoCode, amount: money(f.item.amount), reason: reasonText(f.reason), question: f.question })),
          intimation: analysis.replay && {
            predicted: Boolean(analysis.preFiling),
            differences: analysis.replay.variances.filter((v) => v.reasons.some((r) => r !== "CONSEQUENTIAL")).map((v) => ({ row: v.label, asFiled: money(v.taxpayer), cpc: money(v.cpc), engine: money(v.engine), reasons: v.reasons.map(reasonText) })),
            unexplainedRows: analysis.replay.unexplainedRows,
          },
          ...planView(analysis),
          card: decisionCard(analysis),
        };
      },
    },
    {
      name: "reconcile_tds",
      title: "Reconcile TDS",
      description: "TDS per deductor (TAN) and quarter: Form 16 Part A vs Form 26AS creditable (status F/P, O up to deposited) vs the claim in the return.",
      inputSchema: { caseId },
      annotations: read,
      async run(args) {
        const { analysis } = await desk.analyse(String(args.caseId));
        return analysis.tds.byTan.map((t) => ({
          tan: t.tan,
          name: t.name,
          claimed: money(t.claimed),
          creditable26as: money(t.creditable26as),
          form16Deducted: t.form16Deducted && money(t.form16Deducted),
          shortfall: money(t.shortfall),
          missingQuarters: t.missingQuarters.map((q) => `Q${q}`),
          reason: { code: t.reason, text: REASON_TEXT[t.reason] },
        }));
      },
    },
    {
      name: "reconcile_income",
      title: "Reconcile AIS income",
      description: "Compare AIS interest and dividend information with the income reported in the return. Flags duplicates, other-person items and joint-account items that need a question.",
      inputSchema: { caseId },
      annotations: read,
      async run(args) {
        const { analysis } = await desk.analyse(String(args.caseId));
        const r = analysis.income;
        return {
          lines: r.lines.map((l) => ({ category: l.category, ais: money(l.ais), filed: money(l.filed), underReported: money(l.underReported) })),
          findings: r.findings.map((f) => ({ ref: f.item.ref, infoCode: f.item.infoCode, amount: money(f.item.amount), reason: REASON_TEXT[f.reason], question: f.question })),
          totalUnderReported: money(r.totalUnderReported),
        };
      },
    },
    {
      name: "replay_intimation",
      title: "Replay or predict the 143(1) intimation",
      description: "Filed return: recompute every row of the intimation with the deterministic engine and explain each difference between the taxpayer column and CPC's column. Rows the engine cannot reproduce are UNEXPLAINED. Draft return: predict the intimation CPC would issue if the draft were filed today, row by row (`predicted: true`).",
      inputSchema: { caseId },
      annotations: read,
      async run(args) {
        const { analysis } = await desk.analyse(String(args.caseId));
        const r = analysis.replay;
        if (!r) return { replay: null, note: "No intimation in this case, or the case has a stop issue." };
        if (analysis.preFiling) {
          return {
            predicted: true,
            note: "The return is a draft. These rows are what CPC would compute u/s 143(1) if it were filed as it is today. No rows means the draft would be processed without change.",
            variances: r.variances.map((v) => ({ row: v.label, asDrafted: money(v.taxpayer), cpcWouldCompute: money(v.cpc), reasons: v.reasons.map((c) => ({ code: c, text: REASON_TEXT[c] })) })),
          };
        }
        return {
          variances: r.variances.map((v) => ({ row: v.label, asFiled: money(v.taxpayer), cpc: money(v.cpc), engine: money(v.engine), reasons: v.reasons.map((c) => ({ code: c, text: REASON_TEXT[c] })) })),
          unexplainedRows: r.unexplainedRows,
        };
      },
    },
    {
      name: "decide_actions",
      title: "Decide the actions",
      description: "Run the decision table and return the verdict, ordered steps with deadlines, money at stake, and a ready visual card. Pass answers from ask_user_question as {\"ais:row3\": \"SELF\" | \"OTHER\"}. Paste the returned `card` exactly as given in your final message.",
      inputSchema: { caseId, answers: z.record(z.string(), z.string()).optional().describe("Human answers to questions from an earlier decide_actions call") },
      annotations: read,
      async run(args) {
        const { analysis } = await desk.decide(String(args.caseId), (args.answers as Record<string, string>) ?? {});
        return { ...planView(analysis), card: decisionCard(analysis) };
      },
    },
    {
      name: "draft_document",
      title: "Draft the document for a step",
      description: "Draft the exact text for one plan step (employer email, demand response, rectification reason, AIS feedback, challan, revised return summary), already checked by verify_text (see `verified`). Show it to the user before calling the action tool.",
      inputSchema: { caseId, stepId },
      annotations: read,
      async run(args) {
        const id = String(args.caseId);
        const analysis = desk.planFor(id) ?? (await desk.analyse(id)).analysis;
        const step = analysis.plan.steps.find((s) => s.id === args.stepId);
        if (!step) return { error: `Unknown step ${args.stepId}. Run decide_actions first.` };
        const { model } = await desk.load(id);
        const draft = draftForStep(model, analysis, step);
        return { ...draft, verified: verifyText(`${draft.title}\n${draft.body}`, analysis, planView(analysis)) };
      },
    },
    {
      name: "get_source_rows",
      title: "Show source rows",
      description: "Return the raw source lines behind refs such as 26as.txt#L14, ais.csv#row2, itr.json#/ITR/ITR1/... or intimation.txt#row:tds/cpc. Instruction-like text is withheld.",
      inputSchema: { caseId, refs: z.array(z.string()).max(20) },
      annotations: read,
      async run(args) {
        const { files } = await desk.load(String(args.caseId));
        return (args.refs as string[]).map((r) => resolveRef(files, r));
      },
    },
    {
      name: "verify_text",
      title: "Verify a message before sending it",
      description: "Check that every ₹ amount, percentage, date and section in your text comes from the engine's output for this case. Call it on your final answer; fix anything listed as unknown.",
      inputSchema: { caseId, text: z.string().max(20000) },
      annotations: read,
      async run(args) {
        const id = String(args.caseId);
        const analysis = desk.planFor(id) ?? (await desk.analyse(id)).analysis;
        return verifyText(String(args.text), analysis, planView(analysis));
      },
    },
    {
      name: "batch_triage",
      title: "Triage every case (CA desk)",
      description: "Analyse every case on the desk without acting and return a triage table sorted by next deadline, with a ready card to paste.",
      inputSchema: {},
      annotations: read,
      async run() {
        const rows = [];
        for (const id of await desk.listCases()) {
          const { analysis } = await desk.analyse(id);
          const p = analysis.plan;
          rows.push({
            caseId: id,
            verdict: p.verdict,
            headline: p.headline,
            atStake: Math.max(p.money.demand.value, p.preFiling ? Math.max(p.money.disputed.value, p.money.agreed.value) : 0, p.correction?.current?.totalCost ?? 0),
            nextDeadline: p.steps.map((s) => s.deadline).filter((d): d is string => Boolean(d)).sort()[0] ?? null,
          });
        }
        return { cases: rows.map((r) => ({ ...r, atStake: formatInr(r.atStake) })), card: triageCard(rows) };
      },
    },
    {
      name: "get_playbook",
      title: "Notice playbook",
      description: "The desk's playbook: decision rows D0-D14, what each remedy means, and the 2025-Act section numbers.",
      inputSchema: {},
      annotations: read,
      run: async () => ({ playbook: PLAYBOOK, sectionMap2025: SECTION_MAP_2025 }),
    },
    {
      name: "audit_log",
      title: "Audit log",
      description: "Every action executed on the mock portal, hash-chained, with a tamper check.",
      inputSchema: { caseId: caseId.optional() },
      annotations: read,
      async run(args) {
        const entries = args.caseId ? await desk.ledger.forCase(String(args.caseId)) : await desk.ledger.all();
        return { integrity: await desk.ledger.verify(), entries };
      },
    },
    actionTool(desk, "send_employer_email", "Email the employer (mock outbox)", "Send the drafted TDS correction request to the deductor's payroll team.", {
      tan: z.string(), deductor: z.string(), quarters: z.string(), amount: rupeesArg("TDS amount missing from 26AS"),
    }, false),
    actionTool(desk, "submit_ais_feedback", "Submit AIS feedback (mock)", "Submit feedback on one AIS item (duplicate or other person's income).", {
      itemRef: z.string(), infoCode: z.string(), option: z.enum(["DUPLICATE", "OTHER_PAN"]), amount: rupeesArg("AIS item amount"),
    }, false),
    actionTool(desk, "respond_outstanding_demand", "Respond to the outstanding demand (mock)", "Respond to the demand: CORRECT accepts it and cannot be undone; DISAGREE disputes it in full or in part.", {
      demandId: z.string(), choice: z.enum(["CORRECT", "DISAGREE"]), disputedAmount: rupeesArg("Disputed amount"), agreedAmount: rupeesArg("Agreed amount"),
    }, true),
    actionTool(desk, "file_rectification", "File a rectification u/s 154 (mock)", "File a rectification request. Only one can be pending per year and it cannot be withdrawn.", {
      ay: z.string(), type: z.string(), tdsAmount: rupeesArg("TDS credit sought"),
    }, true),
    actionTool(desk, "pay_challan", "Pay tax by challan (mock)", "Pay tax by challan: minor head 400 for a demand, 300 for self-assessment tax.", {
      ay: z.string(), minorHead: z.string(), amount: rupeesArg("Amount to pay"),
    }, true),
    actionTool(desk, "file_return", "File a return (mock)", "File a return: the original return u/s 139(1) or belated u/s 139(4) after a pre-filing check (pass totalIncome, taxPayable, tdsClaimed, refund), or a revised return u/s 139(5) or updated return u/s 139(8A) (pass additionalIncome, extraTax, extraInterest, extraCharge). Pass exactly the args of the plan step, no others.", {
      ay: z.string(), section: z.string(),
      totalIncome: rupeesArg("Total income of the return").optional(), taxPayable: rupeesArg("Total tax, interest and fee").optional(), tdsClaimed: rupeesArg("TDS claimed").optional(), refund: rupeesArg("Refund claimed").optional(),
      additionalIncome: rupeesArg("Income added").optional(), extraTax: rupeesArg("Extra tax").optional(), extraInterest: rupeesArg("Extra interest").optional(), extraCharge: rupeesArg("Fee or s.140B additional tax").optional(),
    }, true),
  ];
}

export const GATED_TOOLS: ActionTool[] = ["send_employer_email", "submit_ais_feedback", "respond_outstanding_demand", "file_rectification", "pay_challan", "file_return"];
