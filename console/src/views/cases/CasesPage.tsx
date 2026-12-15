import { useMemo, useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Deadline } from "../../components/Deadline.tsx";
import { Dropdown } from "../../components/Dropdown.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import type { CaseSummary, Overview, Verdict } from "../../lib/api.ts";
import { cx, formatDate, RUN_STATUS, VERDICT, when } from "../../lib/format.ts";
import { finding, noticeLine } from "../../lib/plain.ts";
import type { Resource } from "../../state/useResource.ts";
import { caseHref } from "../../state/useRoute.ts";

type Source = "all" | "sample" | "uploaded";

export const needsAction = (c: CaseSummary) => c.verdict === "STOP" || c.verdict === "ASK_USER" || c.steps > 0;

const byDeadline = (a: CaseSummary, b: CaseSummary) => (a.nextDeadline ?? "9999").localeCompare(b.nextDeadline ?? "9999");

export function CasesPage({ overview }: { overview: Resource<Overview> }) {
  const [query, setQuery] = useState("");
  const [verdict, setVerdict] = useState<Verdict | "all">("all");
  const [source, setSource] = useState<Source>("all");
  const [open, setOpen] = useState(false);
  const all = overview.data?.cases ?? [];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all
      .filter((c) => verdict === "all" || c.verdict === verdict)
      .filter((c) => source === "all" || c.source === source)
      .filter((c) => !open || needsAction(c))
      .filter((c) => !q || [c.caseId, c.taxpayer?.name, c.title, c.headline].some((v) => v?.toLowerCase().includes(q)))
      .sort(byDeadline);
  }, [all, query, verdict, source, open]);

  return (
    <main className="space-y-8 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-[34px] leading-[38px]">Cases</h1>
          <p className="mt-2 text-base text-hushed">Every taxpayer on your desk, sorted by the next deadline.</p>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative min-w-[240px] flex-1">
          <span className="sr-only">Search cases</span>
          <Icon name="search" size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-hushed" />
          <input className="field pl-9 text-sm" placeholder="Search by name, case or finding" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <Dropdown
          label="Verdict"
          hideLabel
          className="w-[200px]"
          value={verdict}
          onChange={setVerdict}
          options={[{ value: "all" as const, label: "All verdicts" }, ...(Object.keys(VERDICT) as Verdict[]).map((v) => ({ value: v, label: VERDICT[v].label }))]}
        />
        <Dropdown
          label="Source"
          hideLabel
          className="w-[180px]"
          value={source}
          onChange={setSource}
          options={[
            { value: "all", label: "All sources" },
            { value: "sample", label: "Samples" },
            { value: "uploaded", label: "Added by you" },
          ]}
        />
        <label className="flex items-center gap-2 text-sm text-hushed">
          <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 accent-[var(--ink-700)]" />
          Needs action
        </label>
      </div>

      {overview.loading && !overview.data && <Message icon="running">Loading the cases and running the engine on each one.</Message>}
      {overview.error && !overview.data && <Message icon="alert" tone="text-bad">Could not load the cases: {overview.error}</Message>}
      {overview.data && all.length === 0 && <Message icon="files">No cases yet. Add one with New case.</Message>}
      {overview.data && all.length > 0 && rows.length === 0 && <Message icon="search">No case matches these filters.</Message>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-hushed">
                <th scope="col" className="px-5 py-3 font-normal">Client</th>
                <th scope="col" className="px-5 py-3 font-normal">Notice and finding</th>
                <th scope="col" className="px-5 py-3 font-normal">Verdict</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">At stake</th>
                <th scope="col" className="px-5 py-3 font-normal">Next deadline</th>
                <th scope="col" className="px-5 py-3 font-normal">Last run</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.caseId} className="relative border-b border-line align-top last:border-b-0 hover:bg-frame">
                  <th scope="row" className="px-5 py-4 text-left font-normal">
                    <a href={caseHref(c.caseId)} className="text-base text-text after:absolute after:inset-0 hover:underline hover:decoration-1 hover:underline-offset-4">
                      {c.taxpayer?.name ?? c.title ?? c.caseId}
                    </a>
                    <span className="mt-0.5 flex items-center gap-2">
                      <span className="figure text-xs text-hushed">{c.caseId}</span>
                      {c.source === "uploaded" && <Badge tone="info">Added</Badge>}
                    </span>
                  </th>
                  <td className="max-w-[360px] px-5 py-4">
                    <span className="block text-text">{noticeLine(c)}</span>
                    <span className="block text-hushed">{c.verdict === "STOP" && c.stopReasons[0] ? c.stopReasons[0] : finding(c)}</span>
                  </td>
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
                  <td className="px-5 py-4">
                    {c.lastRun ? (
                      <span className="flex flex-col gap-1">
                        <Badge tone={RUN_STATUS[c.lastRun.status]?.tone ?? "neutral"}>{RUN_STATUS[c.lastRun.status]?.label ?? c.lastRun.status}</Badge>
                        <span className="text-xs text-hushed">{when(c.lastRun.startedAt)}</span>
                      </span>
                    ) : (
                      <span className="text-hushed">Not run</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}