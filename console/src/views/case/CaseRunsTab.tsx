import { Badge } from "../../components/Badge.tsx";
import { Message } from "../../components/Message.tsx";
import { api } from "../../lib/api.ts";
import { count, duration, RUN_STATUS, tokens, usd, when } from "../../lib/format.ts";
import { useResource } from "../../state/useResource.ts";
import { runHref } from "../../state/useRoute.ts";

export function CaseRunsTab({ caseId, refresh }: { caseId: string; refresh: number }) {
  const runs = useResource(api.runs, `case-runs-${caseId}-${refresh}`);
  const rows = (runs.data?.runs ?? []).filter((r) => r.caseId === caseId);
  if (runs.loading && !runs.data) return <Message icon="running">Loading runs.</Message>;
  if (!rows.length) return <p className="text-base text-hushed">Taxwise has not run on this case yet.</p>;
  return (
    <ul className="divide-y divide-line rounded-card border border-line">
      {rows.map((r) => (
        <li key={r.id}>
          <a href={runHref(r.id)} className="flex flex-wrap items-center gap-4 px-5 py-3 text-sm hover:bg-frame">
            <Badge tone={RUN_STATUS[r.status]?.tone ?? "neutral"}>{RUN_STATUS[r.status]?.label ?? r.status}</Badge>
            <span className="min-w-0 flex-1 text-text">{when(r.startedAt)}</span>
            <span className="text-hushed">
              {r.actions.done} done{r.actions.denied ? `, ${r.actions.denied} denied` : ""}{r.actions.refused ? `, ${r.actions.refused} refused` : ""}
            </span>
            <span className="figure text-hushed">{duration(r.startedAt, r.endedAt)}</span>
            <span className="figure text-hushed">{r.metrics ? `${count(tokens(r.metrics))} tokens, ${usd(r.costUsd)}` : "Running"}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
