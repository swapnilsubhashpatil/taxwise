import { useContext } from "react";
import { Badge } from "../../components/Badge.tsx";
import { RefContext } from "../../components/RefChip.tsx";
import type { Money, Variance } from "../../lib/api.ts";
import { cx } from "../../lib/format.ts";

const CAUSE = "CONSEQUENTIAL";

export function MoneyCell({ money, strong }: { money: Money; strong?: boolean }) {
  const open = useContext(RefContext);
  const ref = money.refs.find((r) => !r.startsWith("engine#"));
  return (
    <td className={cx("figure px-4 py-2.5 text-right whitespace-nowrap", strong ? "text-text" : "text-hushed")}>
      {open && ref ? (
        <button type="button" onClick={() => open(ref)} title={`Show ${ref} in the documents`} className="underline decoration-line-input decoration-1 underline-offset-4 hover:text-text hover:decoration-text">
          {money.inr}
        </button>
      ) : (
        money.inr
      )}
    </td>
  );
}

export function VarianceTable({ rows, draft = false }: { rows: Variance[]; draft?: boolean }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-line text-hushed">
            <th scope="col" className="px-4 py-2.5 text-left font-normal">{draft ? "Line on the return" : "Line on the notice"}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-normal">{draft ? "Your draft" : "You filed"}</th>
            <th scope="col" className="px-4 py-2.5 text-right font-normal">{draft ? "Tax office would compute" : "Tax office"}</th>
            {!draft && <th scope="col" className="px-4 py-2.5 text-right font-normal">Taxwise</th>}
            <th scope="col" className="px-4 py-2.5 text-left font-normal">Why it differs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const root = v.reasons.some((r) => r.code !== CAUSE);
            return (
              <tr key={v.row} className="border-b border-line last:border-b-0">
                <th scope="row" className={cx("px-4 py-2.5 text-left font-normal", root ? "text-text" : "text-hushed")}>{v.row}</th>
                <MoneyCell money={v.filed} />
                <MoneyCell money={v.cpc} strong={root} />
                {!draft && <MoneyCell money={v.engine} strong={root} />}
                <td className="px-4 py-2.5">
                  <span className="flex flex-wrap gap-1">
                    {v.reasons.map((r) => r.code === CAUSE ? <span key={r.code} className="text-hushed">{r.label}</span> : <Badge key={r.code} tone="accent">{r.label}</Badge>)}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
