import { APPROVAL } from "./caseData";
import { Status } from "./Marks";

export function ApprovalCard() {
  return (
    <div className="rounded-xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="text-xs text-hushed">Approval needed, step S2</p>
          <p className="num mt-1 text-sm text-ink">{APPROVAL.tool}</p>
        </div>
        <span className="rounded bg-bad-soft px-1.5 py-0.5 text-xs text-bad">{APPROVAL.risk}</span>
      </div>
      <dl className="num grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 px-5 py-4 text-[13px]">
        {APPROVAL.args.map(([key, value]) => (
          <div key={key} className="contents">
            <dt className="text-hushed">{key}</dt>
            <dd className="text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-4">
        <span className="inline-flex h-9 items-center rounded-md bg-accent px-4 text-sm text-ink">Approve once</span>
        <span className="inline-flex h-9 items-center rounded-md bg-frame px-4 text-sm text-ink">Deny</span>
        <span className="ml-auto">
          <Status state="awaiting" />
        </span>
      </div>
    </div>
  );
}
