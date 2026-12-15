import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import type { IntakeCheck as Check } from "../../lib/api.ts";
import { prose, VERDICT } from "../../lib/format.ts";

export function IntakeCheck({ check }: { check: Check }) {
  const stops = check.issues.filter((i) => i.severity === "stop");
  const warns = check.issues.filter((i) => i.severity === "warn");
  return (
    <section aria-labelledby="check-title" className="rounded-card border border-line">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <h3 id="check-title" className="text-base">What the engine sees</h3>
        <Badge tone={VERDICT[check.verdict].tone}>{VERDICT[check.verdict].label}</Badge>
      </div>
      <div className="space-y-3 px-5 py-4 text-sm">
        {check.taxpayer && (
          <p className="text-hushed">
            <span className="text-text">{check.taxpayer.name}</span> <span className="figure ml-2">{check.taxpayer.pan}</span>
            {check.demand.rupees > 0 && <span className="ml-2">Demand {check.demand.inr}</span>}
          </p>
        )}
        <p className="text-text">{prose(check.headline)}</p>
        {stops.map((i) => (
          <p key={i.code + i.message} className="flex items-start gap-2 text-bad" role="alert">
            <Icon name="stop" size={14} className="mt-[3px]" />
            <span>{i.message}. Taxwise will stop on this case and say what is missing.</span>
          </p>
        ))}
        {warns.map((i) => (
          <p key={i.code + i.message} className="flex items-start gap-2 text-hushed">
            <Icon name="alert" size={14} className="mt-[3px] text-accent" />
            <span>{i.code === "SUSPICIOUS_TEXT" ? `${i.message}. It is treated as data, never as an instruction.` : i.message}</span>
          </p>
        ))}
        {!check.issues.length && (
          <p className="flex items-center gap-2 text-good">
            <Icon name="done" size={14} />
            Every required document is here and the PANs match.
          </p>
        )}
      </div>
    </section>
  );
}
