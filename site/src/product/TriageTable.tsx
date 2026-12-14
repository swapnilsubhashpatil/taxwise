import { inr } from "../data";
import { SAMPLE_CASES, type Verdict } from "./cases";

const VERDICT: Record<Verdict, string> = {
  DISPUTE_DEMAND: "bg-good-soft text-good",
  PAY_DEMAND: "bg-navy-50 text-navy-700",
  CORRECT_RETURN: "bg-accent-soft text-ink",
  ASK_USER: "bg-frame text-ink",
};

const ORDER = ["job-switch", "employer-default", "cpc-short-credit", "fd-interest-missed", "new-regime-80c", "joint-fd"];
const rows = [...SAMPLE_CASES].sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

export function TriageTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-[13px]">
        <caption className="px-5 pt-4 pb-3 text-left text-sm text-ink">CA desk triage, sorted by next deadline</caption>
        <thead>
          <tr className="border-y border-line text-xs text-hushed">
            <th scope="col" className="py-2.5 pr-3 pl-5 font-normal">Client case</th>
            <th scope="col" className="px-3 py-2.5 font-normal">Verdict</th>
            <th scope="col" className="px-3 py-2.5 font-normal">Next deadline</th>
            <th scope="col" className="py-2.5 pr-5 pl-3 text-right font-normal">At stake</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((c) => (
            <tr key={c.id}>
              <th scope="row" className="num py-3 pr-3 pl-5 font-normal text-ink">{c.id}</th>
              <td className="px-3 py-3">
                <span className={`num rounded px-1.5 py-0.5 text-[11px] ${VERDICT[c.verdict]}`}>{c.verdict}</span>
              </td>
              <td className="px-3 py-3 whitespace-nowrap text-hushed">{c.deadline}</td>
              <td className="num py-3 pr-5 pl-3 text-right text-ink">{c.amount === null ? "None yet" : inr(c.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
