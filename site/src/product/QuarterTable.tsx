import { inr } from "../data";
import { QUARTERS } from "./caseData";
import { ReasonTag, RefChip } from "./Marks";

export function QuarterTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-[13px]">
        <caption className="px-5 pt-4 pb-3 text-left text-sm text-ink">reconcile_tds: Acme Analytics Pvt Ltd</caption>
        <thead>
          <tr className="border-y border-line text-xs text-hushed">
            <th scope="col" className="py-2.5 pr-3 pl-5 font-normal">Quarter</th>
            <th scope="col" className="px-3 py-2.5 text-right font-normal">Form 16</th>
            <th scope="col" className="px-3 py-2.5 text-right font-normal">26AS</th>
            <th scope="col" className="px-3 py-2.5 font-normal">Why</th>
            <th scope="col" className="py-2.5 pr-5 pl-3 font-normal">Source</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {QUARTERS.map((row) => {
            const missing = row.as26 < row.form16;
            return (
              <tr key={row.q} className={missing ? "bg-accent-soft/40" : ""}>
                <th scope="row" className="py-3 pr-3 pl-5 font-normal text-ink">{row.q}</th>
                <td className="num px-3 py-3 text-right text-ink">{inr(row.form16)}</td>
                <td className={`num px-3 py-3 text-right ${missing ? "text-bad" : "text-ink"}`}>{missing ? "Missing" : inr(row.as26)}</td>
                <td className="px-3 py-3">
                  <ReasonTag kind={missing ? "primary" : "matches"}>{missing ? "Deductor default" : "Matches"}</ReasonTag>
                </td>
                <td className="py-3 pr-5 pl-3">
                  <RefChip>{row.ref}</RefChip>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
