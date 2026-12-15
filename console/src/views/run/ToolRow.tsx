import { useState } from "react";
import { Icon, type IconName } from "../../components/Icon.tsx";
import type { ToolStatus, UiToolCall } from "../../lib/api.ts";
import { cx, toolBase } from "../../lib/format.ts";
import { parseJson } from "../../lib/phases.ts";

const STATUS: Record<ToolStatus, { icon: IconName; tone: string; label: string }> = {
  running: { icon: "running", tone: "text-hushed", label: "Running" },
  awaiting_approval: { icon: "waiting", tone: "text-accent", label: "Waiting for approval" },
  awaiting_answer: { icon: "question", tone: "text-accent", label: "Waiting for an answer" },
  done: { icon: "done", tone: "text-good", label: "Done" },
  denied: { icon: "denied", tone: "text-bad", label: "Denied" },
};

const brief = (args: Record<string, unknown>) =>
  Object.entries(args)
    .filter(([k, v]) => k !== "caseId" && v !== null && typeof v !== "object")
    .slice(0, 3)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(" ");

export function ToolRow({ call }: { call: UiToolCall }) {
  const [open, setOpen] = useState(false);
  const status = STATUS[call.status];
  const parsed = parseJson<unknown>(call.result);
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={!call.result}
        aria-expanded={call.result ? open : undefined}
        className="flex min-h-9 w-full items-center gap-2 px-3 py-1.5 text-left hover:bg-frame disabled:hover:bg-transparent"
      >
        <span className={status.tone}>
          <Icon name={status.icon} size={14} />
          <span className="sr-only">{status.label}</span>
        </span>
        <span className="figure shrink-0 text-xs text-text">{toolBase(call.name)}</span>
        <span className="figure min-w-0 flex-1 truncate text-xs text-hushed">{brief(call.args)}</span>
        {call.result && <Icon name="chevron" size={14} className={cx("text-hushed", open && "rotate-180")} />}
      </button>
      {open && call.result && (
        <pre className="figure mx-3 mb-2 max-h-64 overflow-auto rounded-input bg-frame px-3 py-2 text-xs whitespace-pre-wrap">{parsed ? JSON.stringify(parsed, null, 2) : call.result}</pre>
      )}
    </li>
  );
}
