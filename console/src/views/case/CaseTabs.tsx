import type { KeyboardEvent } from "react";
import type { CaseDetail } from "../../lib/api.ts";
import { cx } from "../../lib/format.ts";
import { CaseRunsTab } from "./CaseRunsTab.tsx";
import { DifferencesTab } from "./DifferencesTab.tsx";
import { PlanTab } from "./PlanTab.tsx";
import { DocumentsTab } from "./DocumentsTab.tsx";
import { SummaryTab } from "./SummaryTab.tsx";

export type TabId = "summary" | "differences" | "plan" | "documents" | "runs";

interface Props {
  detail: CaseDetail;
  tab: TabId;
  onTab: (tab: TabId) => void;
  focusRef: string | null;
  onOpenRef: (ref: string) => void;
  onChanged: () => void;
  refresh: number;
}

export function CaseTabs({ detail, tab, onTab, focusRef, onOpenRef, onChanged, refresh }: Props) {
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "summary", label: "Summary" },
    { id: "differences", label: "Differences", count: detail.variances.filter((v) => v.reasons.some((r) => r.code !== "CONSEQUENTIAL")).length || undefined },
    { id: "plan", label: "Plan", count: detail.steps.length || undefined },
    { id: "documents", label: "Documents", count: detail.files.length },
    { id: "runs", label: "Runs" },
  ];

  const onKey = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = tabs[(tabs.findIndex((t) => t.id === tab) + step + tabs.length) % tabs.length].id;
    onTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Case details" onKeyDown={onKey} className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => onTab(t.id)}
            className={cx("-mb-px flex items-center gap-2 border-b py-3 text-base whitespace-nowrap transition-colors", tab === t.id ? "border-text text-text" : "border-transparent text-hushed hover:text-text")}
          >
            {t.label}
            {t.count !== undefined && <span className="figure rounded-[4px] bg-frame px-1.5 text-xs text-hushed">{t.count}</span>}
          </button>
        ))}
      </div>
      <div id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-8">
        {tab === "summary" && <SummaryTab detail={detail} />}
        {tab === "differences" && <DifferencesTab detail={detail} />}
        {tab === "plan" && <PlanTab detail={detail} />}
        {tab === "documents" && <DocumentsTab detail={detail} focusRef={focusRef} onOpenRef={onOpenRef} onChanged={onChanged} />}
        {tab === "runs" && <CaseRunsTab caseId={detail.caseId} refresh={refresh} />}
      </div>
    </div>
  );
}
