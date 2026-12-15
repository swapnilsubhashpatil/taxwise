import { useEffect, useState } from "react";

export type Route =
  | { page: "dashboard" }
  | { page: "cases" }
  | { page: "triage" }
  | { page: "runs" }
  | { page: "audit" }
  | { page: "agents" }
  | { page: "case"; caseId: string }
  | { page: "run"; runId: string };

function parse(): Route {
  const [page, id] = location.hash.replace(/^#\/?/, "").split("/");
  if (page === "case" && id) return { page: "case", caseId: decodeURIComponent(id) };
  if (page === "runs" && id) return { page: "run", runId: decodeURIComponent(id) };
  if (page === "cases" || page === "triage" || page === "runs" || page === "audit" || page === "agents") return { page };
  return { page: "dashboard" };
}

export const caseHref = (caseId: string) => `#/case/${encodeURIComponent(caseId)}`;

export const runHref = (runId: string) => `#/runs/${encodeURIComponent(runId)}`;

export function useRoute(): Route {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const sync = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  return route;
}
