import { formatInr } from "../domain/money.ts";
import type { Analysis, Plan } from "../engine/decide.ts";
import type { CorrectionCosts } from "../engine/itrU.ts";
import { REASON_LABEL, REASON_TEXT } from "../engine/reasonCodes.ts";

const q = (s: unknown) =>
  `"${String(s ?? "").replace(/```/g, "'''").replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ")}"`;
const arr = (items: string[]) => `[${items.join(", ")}]`;
const tag = (text: string, variant: "success" | "warning" | "danger" | "info") => `Tag(${q(text)}, null, "sm", ${q(variant)})`;
const kpi = (label: string, value: string) => `Card([TextContent(${q(label)}, "small"), TextContent(${q(value)}, "large-heavy")], "sunk")`;

class Program {
  private lines = new Map<string, string>();
  set(name: string, expr: string) {
    this.lines.set(name, expr);
    return name;
  }
  render(): string {
    return ["```openui", ...[...this.lines].map(([k, v]) => `${k} = ${v}`), "```"].join("\n");
  }
}

const VERDICT_VARIANT: Record<Plan["verdict"], "success" | "warning" | "danger" | "info"> = {
  STOP: "warning",
  ASK_USER: "warning",
  NO_ACTION: "success",
  PAY_DEMAND: "info",
  DISPUTE_DEMAND: "success",
  CORRECT_RETURN: "warning",
  AIS_FEEDBACK: "info",
  FIX_BEFORE_FILING: "warning",
  READY_TO_FILE: "success",
};

export function decisionCard(analysis: Analysis): string {
  const { plan, replay } = analysis;
  const p = new Program();
  p.set("root", "Stack([card])");
  const parts = ["hdr", "verdict", "kpis"];
  p.set("hdr", `CardHeader(${q(`Taxwise · ${plan.caseId}`)}, ${q(`AY 2026-27 · as of ${plan.asOf} · rows ${plan.decisionRows.join(", ")}`)})`);
  p.set("verdict", `Callout(${q(VERDICT_VARIANT[plan.verdict])}, ${q(plan.headline)}, ${q(plan.reasons.map((r) => REASON_TEXT[r]).join(" ") || plan.stopReasons.join(" "))})`);
  p.set("kpis", 'Stack([k1, k2, k3, k4], "row", "m", "stretch", "start", true)');
  const pre = plan.preFiling;
  p.set("k1", kpi(pre ? "Demand if filed as it is" : "Demand raised", formatInr(plan.money.demand.value)));
  p.set("k2", kpi(pre ? "At risk until 26AS is fixed" : "Disputed", formatInr(plan.money.disputed.value)));
  p.set("k3", kpi(pre ? (plan.money.refund.value > 0 ? "Refund after fixes" : "To pay before filing") : "Agreed / to pay", formatInr(pre && plan.money.refund.value > 0 ? plan.money.refund.value : plan.money.agreed.value)));
  const nextDeadline = plan.steps.map((s) => s.deadline).filter((d): d is string => Boolean(d)).sort()[0];
  p.set("k4", kpi("Next deadline", nextDeadline ?? "None"));

  if (pre?.fixes.length) {
    parts.push("fixtitle", "fixes");
    const f = pre.fixes;
    p.set("fixtitle", `TextContent(${q("Fix these in the draft before filing")}, "large-heavy")`);
    p.set(
      "fixes",
      `Table([Col("What", ${arr(f.map((x) => q(x.what)))}), Col("In the draft", ${arr(f.map((x) => q(formatInr(x.drafted.value))))}), Col("Should be", ${arr(
        f.map((x) => q(formatInr(x.corrected.value))),
      )}), Col("Why", ${arr(f.map((x) => tag(REASON_LABEL[x.code], "warning")))}), Col("Source", ${arr(f.map((x) => q(x.drafted.refs.join(" "))))})])`,
    );
  }
  if (pre && replay?.variances.length) {
    parts.push("difftitle", "diff");
    const v = replay.variances;
    p.set("difftitle", `TextContent(${q("Predicted intimation u/s 143(1) if this draft is filed unchanged")}, "large-heavy")`);
    p.set(
      "diff",
      `Table([Col("Row", ${arr(v.map((x) => q(x.label)))}), Col("As drafted", ${arr(v.map((x) => q(formatInr(x.taxpayer.value))))}), Col("CPC would compute", ${arr(
        v.map((x) => q(formatInr(x.cpc.value))),
      )}), Col("Why", ${arr(v.map((x) => tag(x.reasons.map((r) => REASON_LABEL[r]).join(", "), x.reasons.includes("CONSEQUENTIAL") ? "info" : "warning")))})])`,
    );
  } else if (replay?.variances.length) {
    parts.push("difftitle", "diff");
    const v = replay.variances;
    p.set("difftitle", `TextContent(${q("Intimation u/s 143(1): where CPC differs from the return")}, "large-heavy")`);
    p.set(
      "diff",
      `Table([Col("Row", ${arr(v.map((x) => q(x.label)))}), Col("As filed", ${arr(v.map((x) => q(formatInr(x.taxpayer.value))))}), Col("CPC", ${arr(
        v.map((x) => q(formatInr(x.cpc.value))),
      )}), Col("Our engine", ${arr(v.map((x) => q(formatInr(x.engine.value))))}), Col("Why", ${arr(
        v.map((x) => tag(x.reasons.map((r) => REASON_LABEL[r]).join(", "), x.reasons.includes("UNEXPLAINED") ? "danger" : x.reasons.includes("CONSEQUENTIAL") ? "info" : "warning")),
      )}), Col("Source", ${arr(v.map((x) => q(x.cpc.refs.join(" "))))})])`,
    );
  }
  if (plan.steps.length) {
    parts.push("stepstitle", "steps");
    p.set("stepstitle", `TextContent(${q("What to do, in this order")}, "large-heavy")`);
    p.set(
      "steps",
      `Steps(${arr(
        plan.steps.map((s) =>
          `StepsItem(${q(`${s.id} · ${s.tool}${s.irreversible ? " · cannot be undone" : ""}`)}, ${q(
            `${s.why}${s.deadline ? ` By ${s.deadline}.` : ""}${s.blockedUntil ? ` Waits until ${s.blockedUntil}.` : ""}`,
          )})`,
        ),
      )})`,
    );
  }
  if (plan.questions.length) {
    parts.push("ask");
    p.set("ask", `Callout("warning", "Question before deciding", ${q(plan.questions.map((x) => x.text).join(" "))})`);
  }
  if (plan.notes.length) {
    parts.push("notes");
    p.set("notes", `Callout("info", "Notes", ${q(plan.notes.join(" "))})`);
  }
  if (plan.correction) parts.push(correctionSection(p, plan.correction));
  parts.push("disclaimer");
  p.set("disclaimer", `TextContent(${q("Synthetic data. Independent project, not affiliated with the Income Tax Department. Not tax advice.")}, "small")`);
  p.set("card", `Card([${parts.join(", ")}])`);
  return p.render();
}

function correctionSection(p: Program, c: CorrectionCosts): string {
  const t = c.timeline;
  p.set("costlabels", arr(t.map((o) => q(`${o.label} (to ${o.until})`))));
  p.set("costvalues", arr(t.map((o) => String(Math.round(o.totalCost / 100)))));
  p.set("costchart", `HorizontalBarChart(costlabels, [Series("Total cost in ₹", costvalues)])`);
  p.set("costtitle", `TextContent(${q(`Cost of correcting the return, by date (now: ${c.current?.label ?? "window closed"})`)}, "large-heavy")`);
  p.set("cost", "Stack([costtitle, costchart])");
  return "cost";
}

export interface TriageRow {
  caseId: string;
  verdict: Plan["verdict"];
  headline: string;
  atStake: number;
  nextDeadline: string | null;
}

export function triageCard(rows: TriageRow[]): string {
  const p = new Program();
  const sorted = [...rows].sort((a, b) => (a.nextDeadline ?? "9999").localeCompare(b.nextDeadline ?? "9999"));
  p.set("root", "Stack([card])");
  p.set("card", "Card([hdr, note, tbl])");
  p.set("hdr", `CardHeader(${q("Taxwise · CA desk triage")}, ${q(`${rows.length} clients, sorted by next deadline`)})`);
  p.set("note", `Callout("info", "No action was taken", "Batch mode only analyses. Open a client to act; every action still needs your approval.")`);
  p.set(
    "tbl",
    `Table([Col("Client case", ${arr(sorted.map((r) => q(r.caseId)))}), Col("Verdict", ${arr(
      sorted.map((r) => tag(r.verdict, VERDICT_VARIANT[r.verdict])),
    )}), Col("₹ at stake", ${arr(sorted.map((r) => q(formatInr(r.atStake))))}), Col("Next deadline", ${arr(
      sorted.map((r) => q(r.nextDeadline ?? "None")),
    )}), Col("Summary", ${arr(sorted.map((r) => q(r.headline)))})])`,
  );
  return p.render();
}
