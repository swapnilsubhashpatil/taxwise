import { Message } from "../../components/Message.tsx";
import type { CaseDetail } from "../../lib/api.ts";
import { stepTitle } from "../../lib/plain.ts";
import { CostOfWaiting } from "./CostOfWaiting.tsx";
import { KpiStrip } from "./KpiStrip.tsx";

export function SummaryTab({ detail }: { detail: CaseDetail }) {
  return (
    <div className="space-y-10">
      {detail.reasons.length > 0 && (
        <section aria-labelledby="why-title">
          <h3 id="why-title" className="micro">Why</h3>
          <ul className="mt-3 max-w-[68ch] space-y-2 text-base leading-[22px]">
            {detail.reasons.map((r) => <li key={r.code}>{r.text}</li>)}
          </ul>
        </section>
      )}
      <KpiStrip detail={detail} />
      {(detail.stopReasons.length > 0 || detail.questions.length > 0 || detail.notes.length > 0) && (
        <div>
          {detail.stopReasons.map((s) => <Message key={s} icon="stop" tone="text-bad">{s}</Message>)}
          {detail.questions.map((q) => <Message key={q.key} icon="question" tone="text-accent">{q.text} Taxwise asks you this when you run it.</Message>)}
          {detail.notes.map((n) => <Message key={n} icon="waiting">{n}</Message>)}
        </div>
      )}
      {detail.steps.length > 0 && (
        <section aria-labelledby="will-do-title">
          <h3 id="will-do-title" className="micro">What Taxwise will do</h3>
          <ol className="mt-3 divide-y divide-line border-y border-line">
            {[...detail.steps].sort((a, b) => a.order - b.order).map((s, i) => (
              <li key={s.id} className="flex items-baseline gap-4 py-3 text-base">
                <span className="figure w-4 shrink-0 text-sm text-hushed">{i + 1}</span>
                <span className="min-w-0 flex-1">{stepTitle(s.tool, s.args)}</span>
                <span className="text-sm text-hushed">{s.done ? "Done" : s.blockedUntil ? "Later" : "Asks you first"}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {detail.correction && <CostOfWaiting correction={detail.correction} />}
    </div>
  );
}
