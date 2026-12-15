import type { CaseDetail } from "../../lib/api.ts";
import { IncomeTable } from "./IncomeTable.tsx";
import { VarianceTable } from "./VarianceTable.tsx";

export function DifferencesTab({ detail }: { detail: CaseDetail }) {
  const income = (detail.income ?? []).filter((r) => r.ais.rupees > 0 || r.filed.rupees > 0);
  if (!detail.variances.length && !income.length)
    return <p className="text-base text-hushed">No differences. The notice matches your return and the documents.</p>;
  return (
    <div className="space-y-10">
      {detail.variances.length > 0 && (
        <section aria-labelledby="notice-diff" className="space-y-3">
          <h3 id="notice-diff" className="text-lg leading-6">Notice vs your return <span className="text-hushed">Click a figure to see where it comes from.</span></h3>
          <VarianceTable rows={detail.variances} />
        </section>
      )}
      {income.length > 0 && (
        <section aria-labelledby="income-diff" className="space-y-3">
          <h3 id="income-diff" className="text-lg leading-6">AIS vs your return <span className="text-hushed">Income the tax department knows about.</span></h3>
          <IncomeTable rows={income} />
        </section>
      )}
    </div>
  );
}
