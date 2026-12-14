import { RefChip } from "./Marks";

const SPLIT = [
  { label: "Demand", value: "₹33,060" },
  { label: "Owed if TDS were credited", value: "₹0" },
  { label: "Disputed", value: "₹33,060" },
];

export function DecisionRule() {
  return (
    <div>
      <p className="px-5 pt-4 pb-3 text-sm text-ink">decide_actions: row D3 of the decision table</p>
      <p className="border-t border-line px-5 py-4 text-[13px] leading-[19px] text-hushed">
        D3: Form 16 shows TDS deducted but Form 26AS lacks it (deductor default). Email the deductor for a 24Q correction, disagree with the demand (s.205),
        rectify only after 26AS updates. Never pay the disputed part.
      </p>
      <dl className="grid border-t border-line sm:grid-cols-3">
        {SPLIT.map((item) => (
          <div key={item.label} className="border-line px-5 py-3 max-sm:not-last:border-b sm:not-last:border-r">
            <dt className="text-xs text-hushed">{item.label}</dt>
            <dd className="num mt-1 text-sm text-ink">{item.value}</dd>
          </div>
        ))}
      </dl>
      <p className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3 text-xs text-hushed">
        Computed by <RefChip>engine#demandIfTdsCredited</RefChip>
      </p>
    </div>
  );
}
