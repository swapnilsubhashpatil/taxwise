import { useEffect, useRef, useState } from "react";
import { Message } from "../../components/Message.tsx";
import { RefContext } from "../../components/RefChip.tsx";
import { api } from "../../lib/api.ts";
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
  const runRef = useRef<HTMLElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const running = session !== null || run.connecting;

  useEffect(() => {
    if (session) setTick((t) => t + 1);
  }, [doneCount, session?.status]);

  useEffect(() => {
    if (!running) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    runRef.current?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }, [running, detail.data !== null]);

  const openRef = (ref: string) => {
    setFocusRef(ref);
    setTab("documents");
    tabsRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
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

  return (
    <RefContext.Provider value={openRef}>
      <main className="space-y-12 pb-24">
        <CaseHeader detail={d} action={running ? null : <RunCallout onRun={run.start} />} />
        {running && (
          <section ref={runRef} aria-labelledby="run-title" className="mx-auto w-full max-w-[760px] scroll-mt-20">
            <div className="mb-5 text-center">
              <h2 id="run-title" className="text-2xl leading-8">Taxwise run</h2>
              <p className="mt-1 text-sm text-hushed">Four steps. When Taxwise needs you, the decision opens inside the step, right here.</p>
            </div>
            {runError && <Message icon="alert" tone="text-bad">{runError}</Message>}
            <RunPanel run={run} detail={d} onError={setRunError} />
          </section>
        )}
        <div ref={tabsRef} className="scroll-mt-20">
          <CaseTabs detail={d} tab={tab} onTab={setTab} focusRef={focusRef} onOpenRef={openRef} onChanged={() => setTick((t) => t + 1)} refresh={tick} />
        </div>
      </main>
    </RefContext.Provider>
  );
}
