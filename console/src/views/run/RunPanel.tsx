import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import type { CaseDetail } from "../../lib/api.ts";
import { errorText, prose } from "../../lib/format.ts";
import { buildPhases } from "../../lib/phases.ts";
import { useElapsed } from "../../state/useElapsed.ts";
import type { Run } from "../../state/useRun.ts";
import { ApprovalPanel } from "./ApprovalPanel.tsx";
import { QuestionPanel } from "./QuestionPanel.tsx";
import { ResultCard } from "./ResultCard.tsx";
import { RunTimeline } from "./RunTimeline.tsx";

export function RunPanel({ run, detail, onError }: { run: Run; detail: CaseDetail; onError: (message: string) => void }) {
  const session = run.session;
  const live = session !== null && (session.status === "starting" || session.status === "running" || session.status === "paused");
  const elapsed = useElapsed(session?.startedAt ?? null, live);
  if (!session) return <Message icon="running">Connecting to the run.</Message>;

  const phases = buildPhases(session, detail, session.subAgents.length ? session.rootThreadId : null);
  const working = phases.find((p) => p.state === "working");
  const pending = session.pending[0];
  const finished = session.status === "done" || session.status === "error";
  const status = session.status === "paused" ? "Waiting for your decision" : session.status === "starting" ? "Starting Taxwise" : (working?.summary ?? "Taxwise is thinking");
  const guard = (p: Promise<void>) => p.catch((e: unknown) => onError(errorText(e)));

  return (
    <div className="space-y-4">
      {!finished && (
        <div role="status" aria-live="polite" className="flex items-center gap-3">
          <p className={session.status === "paused" ? "min-w-0 flex-1 text-sm text-text" : "shimmer min-w-0 flex-1 text-sm"}>{prose(status)}</p>
          <span className="figure text-xs text-hushed">{elapsed} s</span>
          <button type="button" className="btn min-h-8 px-3 text-sm" onClick={() => guard(run.cancel())}>
            <Icon name="stop" size={14} />
            Stop
          </button>
        </div>
      )}
      {run.lost && <Message icon="alert" tone="text-bad">Lost the live connection. Reconnecting.</Message>}

      {finished && <ResultCard session={session} detail={detail} onRestart={() => void guard(run.restart())} />}
      <RunTimeline
        phases={phases}
        decision={
          pending && (
            <>
              {pending.kind === "approval" ? (
                <ApprovalPanel
                  key={pending.toolCallId}
                  pending={pending}
                  step={detail.steps.find((s) => s.id === pending.args.stepId)}
                  calls={session.toolCalls}
                  onDecide={(allow, reason) => run.approve(pending.toolCallId, allow, reason)}
                />
              ) : (
                <QuestionPanel key={pending.toolCallId} pending={pending} onAnswer={(content) => run.answer(pending.toolCallId, content)} />
              )}
              {session.pending.length > 1 && <p className="mt-2 text-sm text-hushed">{session.pending.length - 1} more waiting after this one.</p>}
            </>
          )
        }
      />
    </div>
  );
}
