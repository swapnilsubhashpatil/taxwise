import { useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Markdown } from "../../components/Markdown.tsx";
import { Message } from "../../components/Message.tsx";
import type { CaseSummary, Overview, UiSession } from "../../lib/api.ts";
import { errorText, formatDate, VERDICT } from "../../lib/format.ts";
import { noticeLine } from "../../lib/plain.ts";
import { useElapsed } from "../../state/useElapsed.ts";
import type { Resource } from "../../state/useResource.ts";
import { caseHref } from "../../state/useRoute.ts";
import { useRun } from "../../state/useRun.ts";
import { Deadline } from "../../components/Deadline.tsx";

type Brief = { state: "working" } | { state: "done"; text: string } | null;

function briefFor(session: UiSession | null, caseId: string): Brief {
  const agent = session?.subAgents.find((a) => a.title.includes(caseId));
  if (!session || !agent) return null;
  const message = session.messages.filter((m) => m.threadId === agent.threadId).at(-1);
  if (message) return { state: "done", text: message.text.split("\n").find((l) => l.trim()) ?? message.text };
  return session.status === "done" || session.status === "error" ? { state: "done", text: "No brief returned." } : { state: "working" };
}

const byDeadline = (a: CaseSummary, b: CaseSummary) => (a.nextDeadline ?? "9999").localeCompare(b.nextDeadline ?? "9999");

export function TriagePage({ overview }: { overview: Resource<Overview> }) {
  const run = useRun(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = run.session;
  const live = session !== null && (session.status === "starting" || session.status === "running" || session.status === "paused");
  const elapsed = useElapsed(session?.startedAt ?? null, live);
  const cases = [...(overview.data?.cases ?? [])].sort(byDeadline);
  const summary = session && !live ? session.messages.filter((m) => m.threadId === session.rootThreadId).at(-1) : undefined;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      await run.start();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="space-y-12 pt-14 pb-24 md:pt-20">
      <header className="flex flex-wrap items-end justify-between gap-8">
        <div className="max-w-[720px]">
          <p className="text-base text-hushed">CA desk</p>
          <h1 className="mt-3 text-[34px] leading-[38px] md:text-[48px] md:leading-[50px]">Which client needs you first.</h1>
          <p className="mt-4 text-lg leading-6 text-hushed">Every case, sorted by the next deadline. Taxwise can check them all at once and write a one-line brief per flagged case. It takes no actions.</p>
        </div>
        <div className="w-full max-w-[400px] rounded-card border border-line bg-frame p-6">
          {live ? (
            <div role="status" aria-live="polite" className="flex items-center gap-3">
              <p className="shimmer min-w-0 flex-1 text-base">Checking every case</p>
              <span className="figure text-xs text-hushed">{elapsed} s</span>
              <button type="button" className="btn min-h-8 px-3 text-sm" onClick={() => run.cancel().catch((e: unknown) => setError(errorText(e)))}>
                <Icon name="stop" size={14} />
                Stop
              </button>
            </div>
          ) : (
            <>
              <button type="button" className="btn btn-primary btn-lg w-full" onClick={start} disabled={busy}>
                <Icon name={busy ? "running" : "run"} size={18} />
                {session ? "Run triage again" : "Run triage with Taxwise"}
              </button>
              <p className="mt-3 text-sm text-hushed">About a minute. Read-only, so nothing needs your approval.</p>
            </>
          )}
          {error && <p role="alert" className="mt-3 text-sm text-bad">{error}</p>}
          {session?.error && <p role="alert" className="mt-3 text-sm text-bad">{session.error}</p>}
        </div>
      </header>

      {overview.loading && !overview.data && <Message icon="running">Loading the cases.</Message>}
      {overview.error && !overview.data && <Message icon="alert" tone="text-bad">Could not load the cases: {overview.error}</Message>}
      {overview.data && cases.length === 0 && <Message icon="files">No cases on the desk yet.</Message>}

      {cases.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[860px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-hushed">
                <th scope="col" className="px-5 py-3 font-normal">Client</th>
                <th scope="col" className="px-5 py-3 font-normal">Notice</th>
                <th scope="col" className="px-5 py-3 font-normal">Verdict</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">At stake</th>
                <th scope="col" className="px-5 py-3 font-normal">Deadline</th>
                {session && <th scope="col" className="w-[32%] px-5 py-3 font-normal">Taxwise brief</th>}
              </tr>
            </thead>
            <tbody>
              {cases.map((c) => {
                const brief = briefFor(session, c.caseId);
                return (
                  <tr key={c.caseId} className="border-b border-line align-top last:border-b-0 hover:bg-frame">
                    <th scope="row" className="px-5 py-4 text-left font-normal">
                      <a href={caseHref(c.caseId)} className="text-base text-text underline decoration-line-input decoration-1 underline-offset-4 hover:decoration-text">
                        {c.taxpayer?.name ?? c.caseId}
                      </a>
                    </th>
                    <td className="px-5 py-4">{noticeLine(c)}</td>
                    <td className="px-5 py-4"><Badge tone={VERDICT[c.verdict].tone}>{VERDICT[c.verdict].label}</Badge></td>
                    <td className="figure px-5 py-4 text-right">{c.atStake}</td>
                    <td className="px-5 py-4">
                      {c.nextDeadline ? (
                        <span className="flex flex-col gap-0.5">
                          {formatDate(c.nextDeadline)}
                          <Deadline iso={c.nextDeadline} />
                        </span>
                      ) : (
                        <span className="text-hushed">None</span>
                      )}
                    </td>
                    {session && (
                      <td className="px-5 py-4">
                        {brief?.state === "working" && <span className="shimmer">Writing a brief</span>}
                        {brief?.state === "done" && <span className="reveal block">{brief.text}</span>}
                        {!brief && <span className="text-hushed">Not flagged</span>}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {summary && (
        <details className="group rounded-card border border-line">
          <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3 text-base">
            Read Taxwise’s full triage
            <Icon name="chevron" size={16} className="text-hushed group-open:rotate-180" />
          </summary>
          <div className="border-t border-line px-5 py-4">
            <Markdown text={summary.text} />
          </div>
        </details>
      )}
    </main>
  );
}
