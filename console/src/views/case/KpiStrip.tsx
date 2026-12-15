import type { CaseDetail } from "../../lib/api.ts";
import { cx, formatDate, inr } from "../../lib/format.ts";

export function KpiStrip({ detail }: { detail: CaseDetail }) {
  const current = detail.correction?.timeline.find((t) => t.current);
  const toPay = (detail.money.agreed?.rupees ?? 0) + (current?.total ?? 0);
  const pre = detail.preFiling;
  const tiles: { label: string; value: string; plain?: boolean }[] = pre
    ? [
        { label: "Demand if filed as it is", value: pre.ifFiledAsIs.demand.inr },
        { label: "At risk until 26AS is fixed", value: pre.atRisk.inr },
        pre.refund.rupees > 0 ? { label: "Refund after fixes", value: pre.refund.inr } : { label: "Pay before filing", value: pre.toPay.inr },
        { label: "File by", value: formatDate(pre.deadline), plain: true },
      ]
    : [
    { label: "Demand on the notice", value: detail.demand.inr },
    { label: "You dispute", value: detail.money.disputed?.inr ?? inr(0) },
    { label: "You pay", value: inr(toPay) },
    { label: "Next deadline", value: detail.nextDeadline ? formatDate(detail.nextDeadline) : "None", plain: true },
  ];
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-card border border-line md:grid-cols-4">
      {tiles.map((t) => (
        <div key={t.label} className="border-line px-5 py-4 max-md:odd:border-r max-md:[&:nth-child(-n+2)]:border-b md:border-r md:last:border-r-0">
          <dt className="text-sm text-hushed">{t.label}</dt>
          <dd className={cx("mt-2 text-2xl leading-7 text-text", !t.plain && "figure")}>{t.value}</dd>
        </div>
      ))}
    </dl>
  );
}
