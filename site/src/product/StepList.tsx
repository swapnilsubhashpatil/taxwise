import { STEPS } from "./caseData";
import { Status } from "./Marks";

export function StepList() {
  return (
    <div>
      <p className="px-5 pt-4 pb-3 text-sm text-ink">What to do, in this order</p>
      <ol className="divide-y divide-line border-t border-line">
        {STEPS.map((step) => (
          <li key={step.id} className={`grid gap-2 px-5 py-4 md:grid-cols-[1fr_auto] md:gap-6 ${step.state === "awaiting" ? "bg-accent-soft/40" : ""}`}>
            <div>
              <p className="text-[13px] text-ink">
                {step.id}, <span className="num">{step.tool}</span>
                {step.undo ? "" : <span className="text-hushed">, cannot be undone</span>}
              </p>
              <p className="mt-1 max-w-[36rem] text-[13px] leading-[19px] text-hushed">{step.why}</p>
            </div>
            <Status state={step.state} />
          </li>
        ))}
      </ol>
    </div>
  );
}
