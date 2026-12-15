import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import { RefChip } from "../../components/RefChip.tsx";
import type { CaseDetail, Step } from "../../lib/api.ts";
import { formatDate, formatTime } from "../../lib/format.ts";
import { stepTitle } from "../../lib/plain.ts";

function StepStatus({ step }: { step: Step }) {
  if (step.done) return <Badge tone="good"><Icon name="done" size={14} />Done</Badge>;
  if (step.blockedUntil) return <Badge tone="neutral"><Icon name="blocked" size={14} />Waiting</Badge>;
  return <Badge tone="info">Needs your approval</Badge>;
}

export function PlanTab({ detail }: { detail: CaseDetail }) {
  const steps = [...detail.steps].sort((a, b) => a.order - b.order);
  if (!steps.length)
    return <p className="max-w-[60ch] text-base text-hushed">{detail.questions.length ? "No plan yet. Taxwise needs one answer from you first, then it builds the plan." : "Nothing to do on this case."}</p>;
  return (
    <div className="space-y-4">
      <p className="text-base text-hushed">Taxwise does these in order and asks you before each one.</p>
      <ol className="overflow-hidden rounded-card border border-line">
        {steps.map((step, i) => (
          <li key={step.id} className="flex gap-4 border-b border-line px-5 py-5 last:border-b-0">
            <span className="figure flex size-7 shrink-0 items-center justify-center rounded-button bg-frame text-sm">{i + 1}</span>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-1 text-base text-text">{stepTitle(step.tool, step.args)}</h3>
                <StepStatus step={step} />
                {step.irreversible && !step.done && <Badge tone="bad">Cannot be undone</Badge>}
              </div>
              <p className="max-w-[72ch] text-sm text-hushed">{step.why}</p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                {step.deadline && (
                  <span className="flex items-center gap-1.5 text-hushed">
                    <Icon name="deadline" size={14} />
                    By {formatDate(step.deadline)}
                  </span>
                )}
                {step.blockedUntil && !step.done && <span className="text-hushed">Waits until {step.blockedUntil}</span>}
                {step.done && (
                  <span className="text-good">
                    Acknowledgement <span className="figure">{step.done.acknowledgement}</span>, {formatDate(step.done.at)} {formatTime(step.done.at)}
                  </span>
                )}
              </div>
              {step.refs.length > 0 && (
                <details className="group text-sm">
                  <summary className="btn min-h-8 w-fit cursor-pointer list-none px-3 text-sm">
                    <span className="inline-flex items-center gap-1">Evidence ({step.refs.length}) <Icon name="chevron" size={14} className="group-open:rotate-180" /></span>
                  </summary>
                  <div className="mt-2 flex flex-wrap gap-1">{step.refs.map((r) => <RefChip key={r} value={r} />)}</div>
                </details>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
