import { inr } from "../data";
import { INTIMATION_ROWS } from "./caseData";
import { ReasonTag, RefChip } from "./Marks";

const HEAD = ["Row", "As filed", "Department", "Taxwise", "Why", "Source"];

export function IntimationTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[46rem] text-left text-[13px]">
        <caption className="px-5 pt-4 pb-3 text-left text-sm text-ink">Intimation u/s 143(1): where CPC differs from the return</caption>
        <thead>
          <tr className="border-y border-line text-xs text-hushed">
            {HEAD.map((cell, i) => (
              <th key={cell} scope="col" className={`px-3 py-2.5 font-normal first:pl-5 last:pr-5 ${i > 0 && i < 4 ? "text-right" : ""}`}>
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {INTIMATION_ROWS.map((row) => (
            <tr key={row.label} className={row.kind === "primary" ? "bg-accent-soft/40" : ""}>
              <th scope="row" className="py-3 pr-3 pl-5 font-normal whitespace-nowrap text-ink">
                {row.label}
              </th>
              <td className="num px-3 py-3 text-right text-hushed">{inr(row.filed)}</td>
              <td className="num px-3 py-3 text-right text-ink">{inr(row.cpc)}</td>
              <td className="num px-3 py-3 text-right text-ink">{inr(row.engine)}</td>
              <td className="px-3 py-3">
                <ReasonTag kind={row.kind}>{row.reason}</ReasonTag>
              </td>
              <td className="py-3 pr-5 pl-3">
                <RefChip>{row.ref}</RefChip>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
