import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "../../components/Icon.tsx";
import type { UiToolCall } from "../../lib/api.ts";
import { cx, prose, toolBase } from "../../lib/format.ts";
import type { Phase, PhaseState } from "../../lib/phases.ts";
import { ACTION_TOOLS, doneTitle, stepTitle } from "../../lib/plain.ts";
import { ToolRow } from "./ToolRow.tsx";

const MARK: Record<PhaseState, { icon: IconName; tone: string; label: string }> = {
  waiting: { icon: "idle", tone: "text-faint", label: "Not started" },
  working: { icon: "running", tone: "text-text", label: "Working" },
  needs_you: { icon: "waiting", tone: "text-accent", label: "Needs you" },
  done: { icon: "done", tone: "text-good", label: "Done" },
  skipped: { icon: "idle", tone: "text-faint", label: "Not needed" },
};

function ActionRow({ call }: { call: UiToolCall }) {
  const tool = toolBase(call.name);
  const refused = /REFUSED/.test(call.result ?? "") ? (/"code"\s*:\s*"(\w+)"/.exec(call.result ?? "")?.[1] ?? "REFUSED") : null;
  const ack = !refused ? /TW-[A-Z]+-[0-9A-F]+/.exec(call.result ?? "")?.[0] : null;
  const status = refused
    ? { icon: "alert" as const, tone: "text-bad", text: `Refused by the portal (${refused})` }
    : call.status === "denied"
      ? { icon: "denied" as const, tone: "text-bad", text: "You denied this" }
      : call.status === "awaiting_approval"
        ? { icon: "waiting" as const, tone: "text-accent", text: "Waiting for your approval" }
        : call.status === "done"
          ? { icon: "done" as const, tone: "text-good", text: ack ?? "Done" }
          : { icon: "running" as const, tone: "text-hushed", text: "Sending" };
  return (
    <li className="reveal flex items-start gap-2 py-1.5 text-sm">
      <Icon name={status.icon} size={14} className={cx("mt-[3px]", status.tone)} />
      <span className="min-w-0 flex-1">
        <span className="block text-text">{call.status === "done" && !refused ? doneTitle(tool, call.args) : stepTitle(tool, call.args)}</span>
        <span className={cx("block text-xs", status.tone === "text-good" ? "figure text-hushed" : "text-hushed")}>{status.text}</span>
      </span>
    </li>
  );
}

function PhaseItem({ phase, index, last, decision }: { phase: Phase; index: number; last: boolean; decision?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const mark = MARK[phase.state];
  const actions = phase.id === "act" ? phase.calls.filter((c) => ACTION_TOOLS.has(toolBase(c.name))) : [];
  const quiet = phase.state === "waiting" || phase.state === "skipped";
  return (
    <li className="relative flex gap-4 pb-6 last:pb-0">
      {!last && <span aria-hidden="true" className={cx("absolute top-7 bottom-1 left-[11px] w-px", phase.state === "done" ? "bg-good/40" : "bg-line")} />}
      <span className={cx("relative flex size-6 shrink-0 items-center justify-center rounded-full bg-page", mark.tone)}>
        <Icon name={mark.icon} size={18} />
        <span className="sr-only">{mark.label}</span>
      </span>
      <div className="min-w-0 flex-1">
        <h3 className={cx("text-base leading-6", quiet ? "text-hushed" : "text-text")}>
          <span className="figure mr-2 text-xs text-hushed">{index + 1}</span>
          {phase.title}
        </h3>
        {!quiet && (
          <p key={phase.state + phase.summary} className={cx("reveal mt-0.5 text-sm", phase.state === "working" ? "shimmer" : "text-hushed")}>
            {prose(phase.summary)}
          </p>
        )}
        {actions.length > 0 && <ul className="mt-2">{actions.map((c) => <ActionRow key={c.id} call={c} />)}</ul>}
        {decision && <div className="mt-4">{decision}</div>}
        {phase.calls.length > 0 && (
          <>
            <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn mt-2 min-h-7 px-2.5 text-xs">
              {open ? "Hide" : "Show"} {phase.calls.length} tool {phase.calls.length === 1 ? "call" : "calls"}
              <Icon name="chevron" size={12} className={cx(open && "rotate-180")} />
            </button>
            {open && <ul className="mt-2 rounded-input border border-line">{phase.calls.map((c) => <ToolRow key={c.id} call={c} />)}</ul>}
          </>
        )}
      </div>
    </li>
  );
}

export function RunTimeline({ phases, decision }: { phases: Phase[]; decision?: ReactNode }) {
  const host = phases.findIndex((p) => p.state === "needs_you");
  return (
    <ol aria-label="Run progress" className="rounded-card border border-line p-5">
      {decision && host < 0 && <li className="pb-6">{decision}</li>}
      {phases.map((p, i) => <PhaseItem key={p.id} phase={p} index={i} last={i === phases.length - 1} decision={i === host ? decision : undefined} />)}
    </ol>
  );
}
