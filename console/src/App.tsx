import { useEffect, useState } from "react";
import { api, type UploadFile } from "./lib/api.ts";
import { useResource } from "./state/useResource.ts";
import { useRoute } from "./state/useRoute.ts";
import { AgentsPage } from "./views/agents/AgentsPage.tsx";
import { AuditPage } from "./views/audit/AuditPage.tsx";
import { CasePage } from "./views/case/CasePage.tsx";
import { CasesPage } from "./views/cases/CasesPage.tsx";
import { DashboardPage } from "./views/dashboard/DashboardPage.tsx";
import { NewCaseDrawer } from "./views/intake/NewCaseDrawer.tsx";
import { RunPage } from "./views/runs/RunPage.tsx";
import { RunsPage } from "./views/runs/RunsPage.tsx";
import { Sidebar } from "./views/Sidebar.tsx";
import { StatusBar } from "./views/StatusBar.tsx";
import { TriagePage } from "./views/triage/TriagePage.tsx";

export function App() {
  const route = useRoute();
  const [version, setVersion] = useState(0);
  const [drawer, setDrawer] = useState<{ open: boolean; files: UploadFile[] }>({ open: false, files: [] });
  const overview = useResource(api.overview, `overview-${route.page}-${version}`);

  useEffect(() => {
    const open = (e: Event) => setDrawer({ open: true, files: (e as CustomEvent<UploadFile[] | undefined>).detail ?? [] });
    window.addEventListener("tw:new-case", open);
    return () => window.removeEventListener("tw:new-case", open);
  }, []);

  return (
    <>
      <Sidebar route={route} overview={overview.data} />
      <div className="min-w-0 lg:pl-[232px]">
        <StatusBar />
        <div className="mx-auto max-w-[1360px] px-4 pt-8 md:px-8 xl:px-12">
          {route.page === "dashboard" && <DashboardPage overview={overview} />}
          {route.page === "cases" && <CasesPage overview={overview} />}
          {route.page === "triage" && <TriagePage overview={overview} />}
          {route.page === "runs" && <RunsPage overview={overview} />}
          {route.page === "run" && <RunPage key={route.runId} runId={route.runId} />}
          {route.page === "audit" && <AuditPage overview={overview} />}
          {route.page === "agents" && <AgentsPage overview={overview} />}
          {route.page === "case" && <CasePage key={route.caseId} caseId={route.caseId} />}
        </div>
        <footer className="border-t border-line py-6 text-center text-xs text-hushed lg:hidden">Synthetic cases on a mock portal. Not tax advice.</footer>
      </div>
      <NewCaseDrawer open={drawer.open} initial={drawer.files} onClose={() => setDrawer({ open: false, files: [] })} onCreated={() => setVersion((v) => v + 1)} />
    </>
  );
}
