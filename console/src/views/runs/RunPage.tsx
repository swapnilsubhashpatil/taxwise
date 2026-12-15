import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Markdown } from "../../components/Markdown.tsx";
import { Message } from "../../components/Message.tsx";
import { RefContext } from "../../components/RefChip.tsx";
import { api, type UiSession } from "../../lib/api.ts";
import { AGENT_LABEL, count, duration, RUN_STATUS, tokens, when } from "../../lib/format.ts";
import { useResource } from "../../state/useResource.ts";
import { caseHref } from "../../state/useRoute.ts";
import { useSessionRun, type Run } from "../../state/useRun.ts";
import { RunPanel } from "../run/RunPanel.tsx";
import { ToolRow } from "../run/ToolRow.tsx";

function CaseRun({ caseId, run }: { caseId: string; run: Run }) {
  const detail = useResource(() => api.caseDetail(caseId), `run-case-${caseId}`);
  if (!detail.data) return detail.error ? <Message icon="alert" tone="text-bad">Could not load the case: {detail.error}</Message> : <Message icon="running">Loading the case.</Message>;
  return (
    <RefContext.Provider value={null}>
      <RunPanel run={run} detail={detail.data} onError={() => undefined} />
    </RefContext.Provider>
  );
}

function DeskWideRun({ session }: { session: UiSession }) {
  const root = session.messages.filter((m) => m.threadId === session.rootThreadId).at(-1);
  const briefs = session.subAgents.map((a) => ({ a, m: session.messages.filter((m) => m.threadId === a.threadId).at(-1) }));
  return (
    <div className="space-y-6">
      {root ? (
        <section className="rounded-card border border-line p-5">
          <h2 className="micro">Taxwise’s answer</h2>
          <div className="mt-3"><Markdown text={root.text} /></div>
        </section>
      ) : (
        <Message icon={session.status === "done" ? "done" : "running"}>{session.status === "done" ? "No answer was returned." : "Taxwise is working."}</Message>
      )}
      {briefs.length > 0 && (
        <section className="rounded-card border border-line">
          <h2 className="border-b border-line px-5 py-3 text-base">Sub-agents <span className="text-hushed">{briefs.length}</span></h2>
          <ul className="divide-y divide-line">
            {briefs.map(({ a, m }) => (
              <li key={a.threadId} className="px-5 py-3 text-sm">
                <span className="figure block text-xs text-hushed">{a.title}</span>
                <span className="mt-1 block text-text">{m?.text ?? "Working"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="micro mb-2">Tool calls <span className="figure">{session.toolCalls.length}</span></h2>
        <ul className="rounded-input border border-line">{session.toolCalls.map((c) => <ToolRow key={c.id} call={c} />)}</ul>
      </section>
    </div>
  );
}

export function RunPage({ runId }: { runId: string }) {
  const run = useSessionRun(runId);
  const s = run.session;
  return (
    <main className="space-y-8 pb-24">
      <a href="#/runs" className="btn min-h-8 px-3 text-sm">
        <Icon name="back" size={14} />
        All runs
      </a>
      {!s && <Message icon="running">Opening the run.</Message>}
      {s && (
        <>
          <header className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-base text-hushed">{AGENT_LABEL[s.agent] ?? s.agent}, {when(s.startedAt)}</p>
              <h1 className="mt-2 text-[28px] leading-8">{s.caseId ? <a href={caseHref(s.caseId)} className="hover:underline">{s.caseId}</a> : "Every case on the desk"}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-hushed">
                <Badge tone={RUN_STATUS[s.status]?.tone ?? "neutral"}>{RUN_STATUS[s.status]?.label ?? s.status}</Badge>
                <span className="figure">{duration(s.startedAt, s.endedAt)}</span>
                {s.metrics && <span className="figure">{count(tokens(s.metrics))} tokens</span>}
              </div>
            </div>
            <a href={s.trueforgeUrl} target="_blank" rel="noreferrer" className="btn">
              Open the session in TrueForge
              <Icon name="external" size={14} />
            </a>
          </header>
          {s.error && <Message icon="alert" tone="text-bad">{s.error}</Message>}
          <div className="mx-auto max-w-[760px]">{s.caseId ? <CaseRun caseId={s.caseId} run={run} /> : <DeskWideRun session={s} />}</div>
        </>
      )}
    </main>
  );
}
