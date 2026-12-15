import { useEffect, useState } from "react";
import { Message } from "../../components/Message.tsx";
import { RefContext } from "../../components/RefChip.tsx";
import { api } from "../../lib/api.ts";
import { cx } from "../../lib/format.ts";
import { useResource } from "../../state/useResource.ts";
import { useRun } from "../../state/useRun.ts";
import { RunPanel } from "../run/RunPanel.tsx";
import { CaseHeader } from "./CaseHeader.tsx";
import { CaseTabs, type TabId } from "./CaseTabs.tsx";
import { RunCallout } from "./RunCallout.tsx";

export function CasePage({ caseId }: { caseId: string }) {
  const [tick, setTick] = useState(0);
  const detail = useResource(() => api.caseDetail(caseId), `${caseId}-${tick}`);
  const run = useRun(caseId);
  const [tab, setTab] = useState<TabId>("summary");
  const [focusRef, setFocusRef] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const session = run.session;
  const doneCount = session?.toolCalls.filter((c) => c.status === "done").length ?? 0;

  useEffect(() => {
    if (session) setTick((t) => t + 1);
  }, [doneCount, session?.status]);

  const openRef = (ref: string) => {
    setFocusRef(ref);
    setTab("documents");
  };

  const d = detail.data;
  if (!d && detail.loading) return <main><Message icon="running">Running the engine on this case.</Message></main>;
  if (!d)
    return (
      <main className="space-y-4">
        <Message icon="alert" tone="text-bad">Could not load this case: {detail.error}</Message>
        <a href="#/cases" className="btn">Back to all cases</a>
      </main>
    );

  const running = session !== null || run.connecting;

  return (
    <RefContext.Provider value={openRef}>
      <main className={cx("grid gap-x-10 gap-y-12 pb-24", running && "lg:grid-cols-[minmax(0,1fr)_440px]")}>
        <div className="min-w-0 space-y-12">
          <CaseHeader detail={d} action={running ? null : <RunCallout onRun={run.start} />} />
          <CaseTabs detail={d} tab={tab} onTab={setTab} focusRef={focusRef} onOpenRef={openRef} onChanged={() => setTick((t) => t + 1)} refresh={tick} />
        </div>
        {running && (
          <aside aria-label="Taxwise run" className="max-lg:row-start-1 lg:sticky lg:top-[72px] lg:max-h-[calc(100vh-88px)] lg:self-start lg:overflow-y-auto lg:pb-4">
            <h2 className="mb-4 text-xl leading-[26px]">Taxwise run</h2>
            {runError && <Message icon="alert" tone="text-bad">{runError}</Message>}
            <RunPanel run={run} detail={d} onError={setRunError} />
          </aside>
        )}
      </main>
    </RefContext.Provider>
  );
}
