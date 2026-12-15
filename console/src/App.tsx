import { api } from "./lib/api.ts";
import { useResource } from "./state/useResource.ts";
import { useRoute } from "./state/useRoute.ts";
import { CasePage } from "./views/case/CasePage.tsx";
import { HomePage } from "./views/home/HomePage.tsx";
import { StatusBar } from "./views/StatusBar.tsx";
import { TriagePage } from "./views/triage/TriagePage.tsx";

export function App() {
  const route = useRoute();
  const overview = useResource(api.overview, `overview-${route.page}`);
  return (
    <>
      <StatusBar route={route} />
      <div className="mx-auto max-w-[1440px] px-4 md:px-8 lg:px-12 xl:px-16">
        {(route.page === "dashboard" || route.page === "cases") && <HomePage overview={overview} />}
        {route.page === "triage" && <TriagePage overview={overview} />}
        {route.page === "case" && <CasePage key={route.caseId} caseId={route.caseId} />}
      </div>
      <footer className="border-t border-line py-6 text-center text-xs text-hushed">Synthetic cases on a mock portal. Not tax advice.</footer>
    </>
  );
}
