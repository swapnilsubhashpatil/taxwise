import type { ReactNode } from "react";
import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import type { CaseDetail } from "../../lib/api.ts";
import { cx, prose, VERDICT } from "../../lib/format.ts";
import { Deadline } from "../../components/Deadline.tsx";

export function CaseHeader({ detail, action }: { detail: CaseDetail; action: ReactNode }) {
  const verdict = VERDICT[detail.verdict];
  const notice = detail.stage === "DRAFT" ? "Draft return, not filed yet" : detail.demand.rupees > 0 ? `Tax demand of ${detail.demand.inr}` : "Message about income in AIS";
  return (
    <header className="space-y-6">
      <a href="#/cases" className="btn min-h-8 px-3 text-sm">
        <Icon name="back" size={14} />
        All cases
      </a>
      <div className={cx("grid gap-8", Boolean(action) && "lg:grid-cols-[minmax(0,1fr)_400px] lg:items-end")}>
        <div className="space-y-4">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base text-hushed">
            <span className="text-text">{detail.taxpayer?.name ?? detail.caseId}</span>
            {detail.taxpayer && <span className="figure text-sm">{detail.taxpayer.pan}</span>}
            <span>{notice}</span>
          </p>
          <h1 className="max-w-[24ch] text-[28px] leading-8 md:text-[40px] md:leading-[42px]">{prose(detail.headline)}</h1>
          <div className="flex flex-wrap items-center gap-4">
            <Badge tone={verdict.tone}>{verdict.label}</Badge>
            <Deadline iso={detail.nextDeadline} />
          </div>
        </div>
        {action}
      </div>
    </header>
  );
}
