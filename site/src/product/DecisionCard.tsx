import { CASE } from "./caseData";

export function DecisionCard({ flash = false }: { flash?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-white">
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-3">
        <p className="text-sm text-ink">Taxwise, {CASE.id}</p>
        <p className="num text-[11px] text-hushed">AY 2026-27, rows {CASE.rows}</p>
      </div>
      <div className={`px-5 py-4 ${flash ? "flash" : ""}`}>
        <p className="text-[17px] leading-[23px] text-ink">{CASE.headline}</p>
        <p className="mt-2 text-sm text-hushed">{CASE.reason}</p>
      </div>
      <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
        {CASE.kpis.map((kpi) => (
          <div key={kpi.label} className="border-line px-5 py-3 not-last:border-r max-sm:nth-2:border-r-0 max-sm:nth-[-n+2]:border-b">
            <dt className="text-xs text-hushed">{kpi.label}</dt>
            <dd className="num mt-1 text-sm text-ink">{kpi.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
