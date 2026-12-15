import { Badge } from "../../components/Badge.tsx";
import { Icon } from "../../components/Icon.tsx";
import type { CaseSummary } from "../../lib/api.ts";
import { countdown, cx, formatDate, VERDICT } from "../../lib/format.ts";
import { finding, noticeLine } from "../../lib/plain.ts";
import { caseHref } from "../../state/useRoute.ts";

export function Deadline({ iso }: { iso: string | null }) {
  if (!iso) return <span className="text-sm text-hushed">No deadline</span>;
  const due = countdown(iso);
  return (
    <span className={cx("flex items-center gap-1.5 text-sm", due.urgent ? "text-bad" : "text-hushed")} title={`Next deadline ${formatDate(iso)}`}>
      <Icon name="deadline" size={14} />
      {due.label}
    </span>
  );
}

export function CaseCard({ summary }: { summary: CaseSummary }) {
  const verdict = VERDICT[summary.verdict];
  return (
    <li>
      <a href={caseHref(summary.caseId)} className="flex h-full flex-col gap-5 rounded-card border border-line bg-frame p-6 transition-colors duration-300 hover:bg-frame-strong">
        <span className="flex items-center justify-between gap-3">
          <Badge tone={verdict.tone}>{verdict.label}</Badge>
          <Deadline iso={summary.nextDeadline} />
        </span>
        <span className="block">
          <span className="block text-xl leading-[26px] text-text">{summary.taxpayer?.name ?? summary.caseId}</span>
          <span className="mt-1 block text-base text-text">{noticeLine(summary)}</span>
        </span>
        <span className="mt-auto block border-t border-line pt-4 text-sm text-hushed">{finding(summary)}</span>
      </a>
    </li>
  );
}
