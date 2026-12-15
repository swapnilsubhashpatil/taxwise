import { Icon, type IconName } from "../components/Icon.tsx";
import type { Overview } from "../lib/api.ts";
import { cx } from "../lib/format.ts";
import type { Route } from "../state/useRoute.ts";

interface Item {
  href: string;
  label: string;
  icon: IconName;
  active: (r: Route) => boolean;
  count?: (o: Overview | null) => number | null;
}

const NAV: Item[] = [
  { href: "#/", label: "Dashboard", icon: "dashboard", active: (r) => r.page === "dashboard" },
  { href: "#/cases", label: "Cases", icon: "cases", active: (r) => r.page === "cases" || r.page === "case", count: (o) => o?.cases.length ?? null },
  { href: "#/triage", label: "CA triage", icon: "team", active: (r) => r.page === "triage" },
  { href: "#/runs", label: "Runs", icon: "runs", active: (r) => r.page === "runs" || r.page === "run" },
  { href: "#/audit", label: "Audit", icon: "audit", active: (r) => r.page === "audit", count: (o) => o?.actions ?? null },
  { href: "#/agents", label: "Agents", icon: "agent", active: (r) => r.page === "agents" },
];

export function Sidebar({ route, overview }: { route: Route; overview: Overview | null }) {
  return (
    <nav aria-label="Main" className="border-line max-lg:border-b lg:fixed lg:inset-y-0 lg:left-0 lg:w-[232px] lg:border-r">
      <div className="flex h-14 items-center px-5 max-lg:hidden">
        <a href="#/" className="flex items-center gap-2 text-[17px] text-text">
          <img src="/favicon.svg" alt="" className="size-5" />
          Taxwise
        </a>
      </div>
      <ul className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:py-3">
        {NAV.map((n) => {
          const active = n.active(route);
          const c = n.count?.(overview);
          return (
            <li key={n.href}>
              <a
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={cx("flex items-center gap-2.5 rounded-button px-3 py-2 text-sm whitespace-nowrap", active ? "bg-frame text-text" : "text-hushed hover:bg-frame hover:text-text")}
              >
                <Icon name={n.icon} size={16} />
                <span className="flex-1">{n.label}</span>
                {c !== null && c !== undefined && <span className="figure text-xs text-hushed">{c}</span>}
              </a>
            </li>
          );
        })}
      </ul>
      <p className="px-5 pb-5 text-xs text-hushed max-lg:hidden lg:absolute lg:bottom-0">Synthetic cases on a mock portal. Not tax advice.</p>
    </nav>
  );
}
