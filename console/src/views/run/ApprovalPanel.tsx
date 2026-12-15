import { useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import type { Step, UiPending, UiToolCall } from "../../lib/api.ts";
import { cx, errorText, toolBase } from "../../lib/format.ts";
import { parseJson } from "../../lib/phases.ts";
import { argRows, askTitle, IRREVERSIBLE } from "../../lib/plain.ts";
import { DecisionFrame } from "./DecisionFrame.tsx";

interface Draft {
  title: string;
  to: string;
  body: string;
}

interface Props {
  pending: UiPending;
  step: Step | undefined;
  calls: UiToolCall[];
  onDecide: (allow: boolean, reason?: string) => Promise<void>;
}

export function ApprovalPanel({ pending, step, calls, onDecide }: Props) {
  const [denying, setDenying] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tool = toolBase(pending.name);
  const irreversible = step?.irreversible ?? IRREVERSIBLE.has(tool);
  const draftCall = calls.filter((c) => toolBase(c.name) === "draft_document" && c.args.stepId === pending.args.stepId && c.result).at(-1);
  const draft = parseJson<Draft>(draftCall?.result);
  const rows = argRows(pending.args);

  const decide = async (allow: boolean) => {
    setBusy(true);
    setError(null);
    try {
      await onDecide(allow, allow ? undefined : reason.trim() || undefined);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <DecisionFrame title={askTitle(tool, pending.args)} badge={irreversible ? <Badge tone="bad">Cannot be undone</Badge> : undefined}>
      {step?.why && <p className="text-sm text-hushed">{step.why}</p>}

      {rows.length > 0 && (
        <dl className="divide-y divide-line text-sm">
          {rows.map((r) => (
            <div key={r.label} className="flex justify-between gap-4 py-2">
              <dt className="text-hushed">{r.label}</dt>
              <dd className={cx("text-right text-text", r.figure && "figure")}>{r.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {draft?.body && (
        <details className="group rounded-input border border-line bg-frame">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-2.5 text-sm">
            <span className="text-text">What will be sent</span>
            <Icon name="chevron" size={14} className="text-hushed group-open:rotate-180" />
          </summary>
          <div className="border-t border-line px-4 py-3 text-sm">
            <p className="text-hushed">To: {draft.to}</p>
            <p className="mt-1 text-text">{draft.title}</p>
            <p className="mt-3 max-h-32 overflow-y-auto whitespace-pre-line text-hushed">{draft.body}</p>
          </div>
        </details>
      )}

      {denying && (
        <div>
          <label htmlFor={`deny-${pending.toolCallId}`} className="text-sm text-hushed">Why are you denying it? (optional)</label>
          <textarea id={`deny-${pending.toolCallId}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="field mt-1.5 resize-none text-sm" autoFocus />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}

      <div className="sticky bottom-0 -mx-1 flex gap-3 bg-page px-1 pb-1 pt-3">
        {denying ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => setDenying(false)}>Back</button>
            <button type="button" className="btn btn-dark flex-1" disabled={busy} onClick={() => decide(false)}>Deny this action</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary flex-1" disabled={busy} onClick={() => decide(true)}>
              {busy && <Icon name="running" />}
              Approve
            </button>
            <button type="button" className="btn" disabled={busy} onClick={() => setDenying(true)}>Deny</button>
          </>
        )}
      </div>
    </DecisionFrame>
  );
}
