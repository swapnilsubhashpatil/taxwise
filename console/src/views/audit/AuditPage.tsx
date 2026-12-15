import { useState } from "react";
import { Dropdown } from "../../components/Dropdown.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type Overview } from "../../lib/api.ts";
import { argRows, doneTitle } from "../../lib/plain.ts";
import { formatDate, formatTime, when } from "../../lib/format.ts";
import { useResource, type Resource } from "../../state/useResource.ts";
import { caseHref, runHref } from "../../state/useRoute.ts";

const GUARD_TEXT: Record<string, string> = {
  NO_PLAN: "No plan was made for this case first",
  UNKNOWN_STEP: "The step is not in the engine’s plan",
  WRONG_TOOL: "The action does not match the planned step",
  PLAN_MISMATCH: "The amounts or details differ from the plan",
  STALE_CASE: "A document changed after the plan was made",
  BLOCKED_PREREQ: "The step must wait for something else first",
  OUT_OF_ORDER: "An earlier step is not done yet",
  ALREADY_DONE: "This step was already done",
};

export function AuditPage({ overview }: { overview: Resource<Overview> }) {
  const [caseId, setCaseId] = useState("all");
  const ledger = useResource(api.ledger, "audit-ledger");
  const runs = useResource(api.runs, "audit-runs");
  const entries = [...(ledger.data?.entries ?? [])].reverse().filter((e) => caseId === "all" || e.caseId === caseId);
  const refusals = (runs.data?.runs ?? []).flatMap((r) => r.refusals.map((x) => ({ ...x, run: r }))).filter((x) => caseId === "all" || x.run.caseId === caseId);
  const ids = [...new Set([...(ledger.data?.entries ?? []).map((e) => e.caseId), ...(overview.data?.cases ?? []).map((c) => c.caseId)])].sort();
  const integrity = ledger.data?.integrity;

  return (
    <main className="space-y-8 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-[720px]">
          <h1 className="text-[34px] leading-[38px]">Audit</h1>
          <p className="mt-2 text-base text-hushed">
            Every action on the mock portal, in order. Each entry carries the hash of the one before it, so changing any past entry breaks the chain. Nothing here is real; nothing is filed or paid.
          </p>
        </div>
        {integrity && (
          <span className={integrity.ok ? "flex items-center gap-2 text-base text-good" : "flex items-center gap-2 text-base text-bad"} role="status">
            <Icon name={integrity.ok ? "audit" : "alert"} size={20} />
            {integrity.ok ? `Chain verified, ${ledger.data!.entries.length} ${ledger.data!.entries.length === 1 ? "entry" : "entries"}` : `Chain broken at entry ${integrity.brokenAt}`}
          </span>
        )}
      </header>

      <Dropdown
        label="Case"
        className="w-[280px]"
        value={caseId}
        onChange={setCaseId}
        options={[{ value: "all", label: "All cases" }, ...ids.map((id) => ({ value: id, label: id }))]}
      />

      <section aria-labelledby="ledger-title" className="space-y-3">
        <h2 id="ledger-title" className="text-xl leading-[26px]">Approved and done</h2>
        {ledger.loading && !ledger.data && <Message icon="running">Loading the ledger.</Message>}
        {ledger.error && <Message icon="alert" tone="text-bad">Could not load the ledger: {ledger.error}</Message>}
        {ledger.data && entries.length === 0 && <Message icon="audit">No actions yet. An action lands here only after you approve it and the portal’s checks pass.</Message>}
        {entries.length > 0 && (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-hushed">
                  <th scope="col" className="px-5 py-3 font-normal">No.</th>
                  <th scope="col" className="px-5 py-3 font-normal">When</th>
                  <th scope="col" className="px-5 py-3 font-normal">Action</th>
                  <th scope="col" className="px-5 py-3 font-normal">Details</th>
                  <th scope="col" className="px-5 py-3 font-normal">Acknowledgement and hash</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.seq} className="border-b border-line align-top last:border-b-0">
                    <td className="figure px-5 py-4 text-hushed">{e.seq}</td>
                    <td className="px-5 py-4 whitespace-nowrap">{formatDate(e.at)}<span className="block text-xs text-hushed">{formatTime(e.at)}</span></td>
                    <td className="px-5 py-4">
                      <span className="block text-text">{doneTitle(e.tool, e.args)}</span>
                      <a href={caseHref(e.caseId)} className="figure text-xs text-hushed hover:underline">{e.caseId}, step {e.stepId}</a>
                    </td>
                    <td className="px-5 py-4">
                      <dl className="space-y-0.5 text-xs">
                        {argRows(e.args).map((r) => (
                          <div key={r.label} className="flex gap-2">
                            <dt className="text-hushed">{r.label}</dt>
                            <dd className={r.figure ? "figure text-text" : "text-text"}>{r.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </td>
                    <td className="px-5 py-4">
                      <span className="figure block text-text">{e.acknowledgement}</span>
                      <span className="figure block text-xs text-hushed" title={`hash ${e.hash}\nprevious ${e.prevHash}`}>{e.hash.slice(0, 16)} after {e.prevHash.slice(0, 8)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="refused-title" className="space-y-3">
        <h2 id="refused-title" className="text-xl leading-[26px]">Refused by the portal</h2>
        <p className="max-w-[72ch] text-sm text-hushed">Even after you approve, the portal checks each action against the engine’s plan and the documents. These were stopped by those checks.</p>
        {runs.data && refusals.length === 0 && <Message icon="done">No refusals. Every approved action matched the plan.</Message>}
        {refusals.length > 0 && (
          <ul className="divide-y divide-line rounded-card border border-line">
            {refusals.map((x, i) => (
              <li key={`${x.run.id}-${i}`} className="flex flex-wrap items-start gap-3 px-5 py-3 text-sm">
                <Icon name="alert" size={16} className="mt-0.5 text-bad" />
                <span className="min-w-0 flex-1">
                  <span className="block text-text">{GUARD_TEXT[x.code] ?? x.code}</span>
                  <span className="block text-xs text-hushed">{x.reason}</span>
                  <a href={runHref(x.run.id)} className="figure mt-1 block text-xs text-hushed hover:underline">{x.run.caseId}, {x.tool}{x.stepId ? ` step ${x.stepId}` : ""}, {when(x.run.startedAt)}</a>
                </span>
                <span className="figure rounded-[4px] bg-bad-soft px-1.5 text-xs text-bad">{x.code}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
