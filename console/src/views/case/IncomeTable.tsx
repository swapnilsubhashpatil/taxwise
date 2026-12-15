import type { IncomeRow } from "../../lib/api.ts";
import { MoneyCell } from "./VarianceTable.tsx";

const CATEGORY: Record<string, string> = {
  interestSavings: "Savings account interest",
  interestDeposits: "Fixed deposit interest",
  dividends: "Dividends",
};

export function IncomeTable({ rows }: { rows: IncomeRow[] }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-line text-hushed">
            <th scope="col" className="px-4 py-2.5 text-left font-normal">Income</th>
            <th scope="col" className="px-4 py-2.5 text-right font-normal">In AIS</th>
            <th scope="col" className="px-4 py-2.5 text-right font-normal">In your return</th>
            <th scope="col" className="px-4 py-2.5 text-right font-normal">Not reported</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.category} className="border-b border-line last:border-b-0">
              <th scope="row" className="px-4 py-2.5 text-left font-normal">{CATEGORY[r.category] ?? r.category}</th>
              <MoneyCell money={r.ais} />
              <MoneyCell money={r.filed} />
              <MoneyCell money={r.underReported} strong={r.underReported.rupees > 0} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
