import { useEffect, useState, type ReactNode } from "react";
import { Badge } from "../../components/Badge.tsx";
import { DropZone } from "../../components/DropZone.tsx";
import { Icon, type IconName } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type Overview, type RunSummary, type UiPending } from "../../lib/api.ts";
import { AGENT_LABEL, count, countdown, cx, daysUntil, formatDate, formatTime, inr, isToday, RUN_STATUS, toolBase, tokens, usd, VERDICT, when } from "../../lib/format.ts";
import { readPicked } from "../../lib/files.ts";
import { askTitle, doneTitle } from "../../lib/plain.ts";
import { useResource, type Resource } from "../../state/useResource.ts";
import { caseHref, runHref } from "../../state/useRoute.ts";
import { needsAction } from "../cases/CasesPage.tsx";

const pendingTitle = (p: UiPending) => (p.kind === "question" ? (typeof p.args.question === "string" ? p.args.question : "Taxwise has a question") : askTitle(toolBase(p.name), p.args));

function Tile({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: string }) {
  return (
    <div className="border-line px-5 py-4 max-lg:border-b lg:border-r lg:last:border-r-0">
      <dt className="text-sm text-hushed">{label}</dt>
      <dd className={cx("figure mt-2 text-2xl leading-7", tone ?? "text-text")}>{value}</dd>
      {note && <dd className="mt-1 text-xs text-hushed">{note}</dd>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card border border-line">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h2 className="text-base">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ href, icon, tone, title, note, right }: { href: string; icon: IconName; tone: string; title: ReactNode; note: ReactNode; right?: ReactNode }) {
  return (
    <li>
      <a href={href} className="flex items-start gap-3 px-5 py-3 text-sm hover:bg-frame">
        <Icon name={icon} size={16} className={cx("mt-0.5", tone)} />
        <span className="min-w-0 flex-1">
          <span className="block text-text">{title}</span>
          <span className="block text-xs text-hushed">{note}</span>
        </span>
        {right}
      </a>
    </li>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="px-5 py-4 text-sm text-hushed">{children}</p>;

export function DashboardPage({ overview }: { overview: Resource<Overview> }) {
  const [tick, setTick] = useState(0);
  const runs = useResource(api.runs, `runs-${tick}`);
  const ledger = useResource(api.ledger, `ledger-${tick}`);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 8000);
    return () => clearInterval(timer);
  }, []);

  const cases = overview.data?.cases ?? [];
  const allRuns: RunSummary[] = runs.data?.runs ?? [];
  const live = allRuns.filter((r) => r.status === "paused" || r.status === "running" || r.status === "starting");
  const waiting = allRuns.flatMap((r) => (r.status === "paused" ? r.pending.map((p) => ({ run: r, p })) : []));
  const stopped = cases.filter((c) => c.verdict === "STOP");
  const asks = cases.filter((c) => c.verdict === "ASK_USER" && !c.lastRun);
  const open = cases.filter(needsAction);
  const atStake = open.reduce((s, c) => s + c.atStakeRupees, 0);
  const dueSoon = cases.filter((c) => c.nextDeadline && daysUntil(c.nextDeadline) <= 7);
  const today = allRuns.filter((r) => isToday(r.startedAt));
  const costToday = today.reduce((s, r) => s + (r.costUsd ?? 0), 0);
  const deadlines = cases.filter((c) => c.nextDeadline && daysUntil(c.nextDeadline) <= 30).sort((a, b) => a.nextDeadline!.localeCompare(b.nextDeadline!));
  const nameOf = (id: string | null) => (id ? (cases.find((c) => c.caseId === id)?.taxpayer?.name ?? id) : "All cases");
  const recentActions = [...(ledger.data?.entries ?? [])].reverse().slice(0, 5);
  const needsYou = waiting.length + stopped.length + asks.length;

  if (overview.loading && !overview.data) return <main><Message icon="running">Loading your desk.</Message></main>;
  if (overview.error && !overview.data) return <main><Message icon="alert" tone="text-bad">Could not load the desk: {overview.error}</Message></main>;

  return (
    <main className="space-y-8 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[34px] leading-[38px]">Your desk</h1>
          <p className="mt-2 text-base text-hushed">
            {needsYou ? `${needsYou} ${needsYou === 1 ? "thing needs" : "things need"} you.` : "Nothing is waiting for you."} {cases.length} {cases.length === 1 ? "case" : "cases"} on the desk.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <a href="#/triage" className="btn">
            <Icon name="team" />
            Triage all cases
          </a>
        </div>
      </header>

      <dl className="grid overflow-hidden rounded-card border border-line sm:grid-cols-2 lg:grid-cols-5">
        <Tile label="Open notices" value={count(open.length)} note={`of ${cases.length} cases`} />
        <Tile label="At stake" value={inr(atStake)} note="demands and correction costs" />
        <Tile label="Due in 7 days" value={count(dueSoon.length)} tone={dueSoon.length ? "text-bad" : undefined} note={dueSoon.length ? "including overdue" : "nothing urgent"} />
        <Tile label="Waiting for you" value={count(waiting.length)} tone={waiting.length ? "text-accent" : undefined} note={`${live.length} live ${live.length === 1 ? "run" : "runs"}`} />
        <Tile label="Runs today" value={count(today.length)} note={today.length ? `${usd(costToday)} estimated` : "no model spend yet"} />
      </dl>

      {cases.length === 0 && (
        <DropZone
          onFiles={async (files) => {
            const r = await readPicked(files);
            window.dispatchEvent(new CustomEvent("tw:new-case", { detail: r.files }));
          }}
          title="Add your first notice"
          hint="Drop the taxpayer’s documents, or open New case to paste a spec or pick a test case."
        />
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Needs you now" action={<span className="figure text-sm text-hushed">{needsYou}</span>}>
          {needsYou === 0 ? (
            <Empty>Nothing is waiting. Approvals and questions from running cases show up here.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {waiting.map(({ run, p }) => (
                <Row
                  key={p.toolCallId}
                  href={run.caseId ? caseHref(run.caseId) : runHref(run.id)}
                  icon={p.kind === "question" ? "question" : "waiting"}
                  tone="text-accent"
                  title={pendingTitle(p)}
                  note={`${nameOf(run.caseId)}, ${p.kind === "question" ? "answer to continue" : "approve or deny"}`}
                  right={<Badge tone="accent">{p.kind === "question" ? "Question" : "Approval"}</Badge>}
                />
              ))}
              {stopped.map((c) => (
                <Row key={c.caseId} href={caseHref(c.caseId)} icon="stop" tone="text-bad" title={`${c.taxpayer?.name ?? c.title ?? c.caseId}: Taxwise stopped`} note={c.stopReasons[0] ?? c.headline} right={<Badge tone="bad">Fix the documents</Badge>} />
              ))}
              {asks.map((c) => (
                <Row key={c.caseId} href={caseHref(c.caseId)} icon="question" tone="text-accent" title={`${c.taxpayer?.name ?? c.caseId}: needs one answer`} note="Run Taxwise and it asks you before deciding" right={<Badge tone="accent">Run to answer</Badge>} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Deadlines, next 30 days" action={<a href="#/cases" className="btn min-h-8 px-3 text-sm">All cases</a>}>
          {deadlines.length === 0 ? (
            <Empty>No deadline in the next 30 days.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {deadlines.map((c) => {
                const due = countdown(c.nextDeadline!);
                return (
                  <Row
                    key={c.caseId}
                    href={caseHref(c.caseId)}
                    icon="deadline"
                    tone={due.urgent ? "text-bad" : "text-hushed"}
                    title={c.taxpayer?.name ?? c.caseId}
                    note={`${formatDate(c.nextDeadline!)}, ${VERDICT[c.verdict].label.toLowerCase()}`}
                    right={
                      <span className="text-right">
                        <span className="figure block text-sm text-text">{c.atStake}</span>
                        <span className={cx("block text-xs", due.urgent ? "text-bad" : "text-hushed")}>{due.label}</span>
                      </span>
                    }
                  />
                );
              })}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Recent runs" action={<a href="#/runs" className="btn min-h-8 px-3 text-sm">All runs</a>}>
          {allRuns.length === 0 ? (
            <Empty>No runs yet. Open a case and run Taxwise.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {allRuns.slice(0, 5).map((r) => (
                <Row
                  key={r.id}
                  href={runHref(r.id)}
                  icon={r.status === "done" ? "done" : r.status === "error" ? "alert" : r.status === "paused" ? "waiting" : "running"}
                  tone={r.status === "done" ? "text-good" : r.status === "error" ? "text-bad" : "text-accent"}
                  title={`${AGENT_LABEL[r.agent] ?? r.agent}: ${nameOf(r.caseId)}`}
                  note={`${when(r.startedAt)}, ${count(tokens(r.metrics))} tokens, ${usd(r.costUsd)}`}
                  right={<Badge tone={RUN_STATUS[r.status]?.tone ?? "neutral"}>{RUN_STATUS[r.status]?.label ?? r.status}</Badge>}
                />
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent actions on the portal"
          action={
            <a href="#/audit" className={cx("btn min-h-8 px-3 text-sm", ledger.data?.integrity.ok === false && "text-bad")}>
              <Icon name="audit" size={14} />
              {ledger.data?.integrity.ok === false ? `Chain broken at #${ledger.data.integrity.brokenAt}` : "Audit"}
            </a>
          }
        >
          {recentActions.length === 0 ? (
            <Empty>No actions yet. Every approved action is recorded here with its acknowledgement.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {recentActions.map((e) => (
                <Row
                  key={e.seq}
                  href={caseHref(e.caseId)}
                  icon="act"
                  tone="text-good"
                  title={doneTitle(e.tool, e.args)}
                  note={<><span className="figure">{e.acknowledgement}</span>, {nameOf(e.caseId)}, {formatTime(e.at)}</>}
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </main>
  );
}
