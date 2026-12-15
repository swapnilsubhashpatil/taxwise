import { Badge } from "../../components/Badge.tsx";
import type { CaseDetail } from "../../lib/api.ts";
import { cx, formatDate, inr } from "../../lib/format.ts";

export function CostOfWaiting({ correction }: { correction: NonNullable<CaseDetail["correction"]> }) {
  return (
    <section aria-labelledby="waiting-title" className="space-y-3">
      <h3 id="waiting-title" className="text-lg leading-6">Cost of waiting <span className="text-hushed">The same fix costs more later.</span></h3>
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-line text-left text-hushed">
              <th scope="col" className="px-4 py-2.5 font-normal">How you fix it</th>
              <th scope="col" className="px-4 py-2.5 font-normal">When</th>
              <th scope="col" className="px-4 py-2.5 text-right font-normal">Total cost</th>
            </tr>
          </thead>
          <tbody>
            {correction.timeline.map((t) => (
              <tr key={t.label} className={cx("border-b border-line last:border-b-0", t.current ? "bg-accent-soft/50" : "text-hushed")}>
                <th scope="row" className="px-4 py-2.5 text-left font-normal">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={t.current ? "text-text" : ""}>{t.label}</span>
                    {t.current && <Badge tone="accent">Now</Badge>}
                  </span>
                </th>
                <td className="px-4 py-2.5 whitespace-nowrap">{formatDate(t.from)} to {formatDate(t.until)}</td>
                <td className={cx("figure px-4 py-2.5 text-right", t.current && "text-text")}>{inr(t.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
