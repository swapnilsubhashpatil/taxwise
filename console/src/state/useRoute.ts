import { useEffect, useState } from "react";

export type Route = { page: "home" } | { page: "triage" } | { page: "case"; caseId: string };

function parse(): Route {
  const [page, id] = location.hash.replace(/^#\/?/, "").split("/");
  if (page === "case" && id) return { page: "case", caseId: decodeURIComponent(id) };
  if (page === "triage") return { page: "triage" };
  return { page: "home" };
}

export const caseHref = (caseId: string) => `#/case/${encodeURIComponent(caseId)}`;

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
