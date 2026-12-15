import { useEffect, useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Dropdown } from "../../components/Dropdown.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type Overview } from "../../lib/api.ts";
import { AGENT_LABEL, count, cx, duration, RUN_STATUS, tokens, usd, when } from "../../lib/format.ts";
import { useResource, type Resource } from "../../state/useResource.ts";
import { caseHref, runHref } from "../../state/useRoute.ts";

const AGENTS = ["all", "taxwise-desk", "taxwise-batch", "taxwise-watcher"] as const;

export function RunsPage({ overview }: { overview: Resource<Overview> }) {
  const [tick, setTick] = useState(0);
  const [agent, setAgent] = useState<(typeof AGENTS)[number]>("all");
  const runs = useResource(api.runs, `runs-${tick}`);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 10_000);
    return () => clearInterval(timer);
  }, []);

  const all = runs.data?.runs ?? [];
  const rows = all.filter((r) => agent === "all" || r.agent === agent);
  const totalTokens = rows.reduce((s, r) => s + tokens(r.metrics), 0);
  const totalCost = rows.reduce((s, r) => s + (r.costUsd ?? 0), 0);
  const finished = rows.filter((r) => r.metrics);
  const avgSeconds = finished.length ? Math.round(finished.reduce((s, r) => s + (r.metrics?.seconds ?? 0), 0) / finished.length) : 0;
  const nameOf = (id: string | null) => (id ? (overview.data?.cases.find((c) => c.caseId === id)?.taxpayer?.name ?? id) : "All cases");

  return (
    <main className="space-y-8 pb-24">
      <header>
        <h1 className="text-[34px] leading-[38px]">Runs</h1>
        <p className="mt-2 text-base text-hushed">Every Taxwise run on this desk, kept across restarts. Each one is a TrueForge session you can open.</p>
      </header>

      <dl className="grid overflow-hidden rounded-card border border-line sm:grid-cols-4">
        {[
          { label: "Runs", value: count(rows.length) },
          { label: "Tokens", value: count(totalTokens) },
          { label: "Estimated cost", value: usd(totalCost) },
          { label: "Average run", value: `${avgSeconds} s` },
        ].map((t) => (
          <div key={t.label} className="border-line px-5 py-4 max-sm:border-b sm:border-r sm:last:border-r-0">
            <dt className="text-sm text-hushed">{t.label}</dt>
            <dd className="figure mt-2 text-2xl leading-7">{t.value}</dd>
          </div>
        ))}
      </dl>
      {runs.data && <p className="-mt-5 text-xs text-hushed">Cost estimated from token counts at list prices for {runs.data.model.split("/").pop()} (as of {runs.data.pricesAsOf}).</p>}

      <Dropdown
        label="Agent"
        hideLabel
        className="w-[220px]"
        value={agent}
        onChange={setAgent}
        options={AGENTS.map((a) => ({ value: a, label: a === "all" ? "All agents" : AGENT_LABEL[a]! }))}
      />

      {runs.loading && !runs.data && <Message icon="running">Loading runs.</Message>}
      {runs.error && !runs.data && <Message icon="alert" tone="text-bad">Could not load runs: {runs.error}</Message>}
      {runs.data && rows.length === 0 && <Message icon="runs">No runs yet. Open a case and run Taxwise, or run the CA triage.</Message>}

      {rows.length > 0 && (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-[960px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-hushed">
                <th scope="col" className="px-5 py-3 font-normal">Started</th>
                <th scope="col" className="px-5 py-3 font-normal">Agent and case</th>
                <th scope="col" className="px-5 py-3 font-normal">Status</th>
                <th scope="col" className="px-5 py-3 font-normal">Actions</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">Time</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">Tokens</th>
                <th scope="col" className="px-5 py-3 text-right font-normal">Cost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="relative border-b border-line align-top last:border-b-0 hover:bg-frame">
                  <td className="px-5 py-4 whitespace-nowrap">
                    <a href={runHref(r.id)} className="text-text after:absolute after:inset-0">{when(r.startedAt)}</a>
                  </td>
                  <td className="px-5 py-4">
                    <span className="block text-text">{AGENT_LABEL[r.agent] ?? r.agent}</span>
                    <span className="block text-hushed">
                      {r.caseId ? <a href={caseHref(r.caseId)} className="relative z-10 hover:underline">{nameOf(r.caseId)}</a> : nameOf(null)}
                      {r.subAgents > 0 && `, ${r.subAgents} sub-agents`}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <Badge tone={RUN_STATUS[r.status]?.tone ?? "neutral"}>{RUN_STATUS[r.status]?.label ?? r.status}</Badge>
                    {r.error && <span className="mt-1 block max-w-[240px] truncate text-xs text-bad" title={r.error}>{r.error}</span>}
                  </td>
                  <td className="px-5 py-4 text-hushed">
                    {r.actions.done + r.actions.denied + r.actions.refused === 0 ? (
                      "None"
                    ) : (
                      <span className="flex flex-col">
                        {r.actions.done > 0 && <span className="text-good">{r.actions.done} done</span>}
                        {r.actions.denied > 0 && <span>{r.actions.denied} denied</span>}
                        {r.actions.refused > 0 && <span className="text-bad">{r.actions.refused} refused by the portal</span>}
                      </span>
                    )}
                  </td>
                  <td className="figure px-5 py-4 text-right">{duration(r.startedAt, r.endedAt)}</td>
                  <td className="figure px-5 py-4 text-right">{r.metrics ? count(tokens(r.metrics)) : "Running"}</td>
                  <td className="figure px-5 py-4 text-right">{r.metrics ? usd(r.costUsd) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
