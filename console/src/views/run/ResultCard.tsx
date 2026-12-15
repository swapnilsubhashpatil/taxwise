import type { ReactNode } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Markdown } from "../../components/Markdown.tsx";
import type { CaseDetail, UiSession } from "../../lib/api.ts";
import { count, countdown, formatDate, formatTime, prose, toolBase } from "../../lib/format.ts";
import { decidedHeadline, parseJson } from "../../lib/phases.ts";
import { ACTION_TOOLS, doneTitle, stepTitle } from "../../lib/plain.ts";

interface Ack {
  status?: string;
  acknowledgement?: string;
  recordedAt?: string;
}

function List({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section>
      <h3 className="micro">{title}</h3>
      {children.length ? <ul className="mt-2 divide-y divide-line">{children}</ul> : <p className="mt-2 text-sm text-hushed">{empty}</p>}
    </section>
  );
}

export function ResultCard({ session, detail, onRestart }: { session: UiSession; detail: CaseDetail; onRestart: () => void }) {
  const actions = session.toolCalls.filter((c) => ACTION_TOOLS.has(toolBase(c.name)));
  const done = actions.flatMap((c) => {
    const ack = parseJson<Ack>(c.result);
    return c.status === "done" && ack?.status === "DONE" ? [{ call: c, ack }] : [];
  });
  const doneSteps = new Set(done.map((d) => d.call.args.stepId));
  const denied = new Set(actions.filter((c) => c.status === "denied").map((c) => c.args.stepId));
  const open = detail.steps.filter((s) => !s.done && !doneSteps.has(s.id)).sort((a, b) => a.order - b.order);
  const next = open.filter((s) => s.deadline && !s.blockedUntil).sort((a, b) => a.deadline!.localeCompare(b.deadline!))[0];
  const answer = session.messages.filter((m) => m.threadId === session.rootThreadId).at(-1);
  const m = session.metrics;

  return (
    <section aria-label="Result" className="reveal rounded-card border border-line">
      <div className="space-y-2 border-b border-line p-5">
        <p className="micro">{session.status === "error" ? "Run stopped" : "Result"}</p>
        <h2 className="text-xl leading-[26px]">{prose(decidedHeadline(session) ?? detail.headline)}</h2>
        {session.error && <p role="alert" className="text-sm text-bad">{session.error}</p>}
      </div>
      <div className="space-y-6 p-5">
        <List title="Done" empty="No actions were taken.">
          {done.map(({ call, ack }) => (
            <li key={call.id} className="flex items-start gap-2 py-2 text-sm">
              <Icon name="done" size={16} className="mt-0.5 text-good" />
              <span className="min-w-0 flex-1">
                <span className="block">{doneTitle(toolBase(call.name), call.args)}</span>
                <span className="figure block text-xs text-hushed">
                  {ack.acknowledgement}
                  {ack.recordedAt && `, ${formatTime(ack.recordedAt)}`}
                </span>
              </span>
            </li>
          ))}
        </List>
        <List title="Waiting" empty="Nothing left to do on this case.">
          {open.map((s) => (
            <li key={s.id} className="flex items-start gap-2 py-2 text-sm">
              <Icon name={denied.has(s.id) ? "denied" : "blocked"} size={16} className="mt-0.5 text-hushed" />
              <span className="min-w-0 flex-1">
                <span className="block">{stepTitle(s.tool, s.args)}</span>
                <span className="block text-xs text-hushed">{denied.has(s.id) ? "You denied this" : s.blockedUntil ? `Waits until ${s.blockedUntil}` : "Not done yet"}</span>
              </span>
            </li>
          ))}
        </List>
        {next?.deadline && (
          <section>
            <h3 className="micro">Next deadline</h3>
            <p className="mt-2 text-sm">
              {formatDate(next.deadline)} <span className="text-hushed">({countdown(next.deadline).label}): {stepTitle(next.tool, next.args)}</span>
            </p>
          </section>
        )}
        {answer && (
          <details className="group rounded-input border border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-sm">
              Read Taxwise’s full answer
              <Icon name="chevron" size={14} className="text-hushed group-open:rotate-180" />
            </summary>
            <div className="border-t border-line px-4 py-3">
              <Markdown text={answer.text} />
            </div>
          </details>
        )}
        <p className="figure text-xs text-hushed">
          {m ? `${m.seconds} s, ${count(m.inputTokens + m.outputTokens + m.cacheReadTokens)} tokens, ` : ""}
          {session.toolCalls.length} tool calls
        </p>
        <div className="flex flex-wrap gap-3">
          <a href={session.trueforgeUrl} target="_blank" rel="noreferrer" className="btn">
            Open in TrueForge
            <Icon name="external" size={14} />
          </a>
          <ConfirmDialog
            trigger={<><Icon name="reset" size={14} />Run again</>}
            title="Run Taxwise again?"
            body="This clears the recorded actions on the mock portal, for every case, then starts a fresh run on this one."
            confirm="Clear and run again"
            onConfirm={onRestart}
          />
        </div>
      </div>
    </section>
  );
}
