import { useEffect, useState } from "react";
import { Icon } from "../components/Icon.tsx";
import { api } from "../lib/api.ts";
import { cx } from "../lib/format.ts";
import { openNewCase } from "../lib/files.ts";
import { useResource } from "../state/useResource.ts";

const prettyModel = (id: string) =>
  id
    .split("/")
    .pop()!
    .replace(/-(\d+)-(\d+)$/, " $1.$2")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

function SystemState({ ready, checking }: { ready: boolean; checking: boolean }) {
  const label = checking ? "Checking" : ready ? "Ready" : "Not running";
  return (
    <span className={cx("flex items-center gap-1.5 text-sm", checking ? "text-hushed" : ready ? "text-good" : "text-bad")} title="Agent harness, tax tools and model">
      <Icon name={checking ? "running" : ready ? "done" : "alert"} size={16} />
      {label}
    </span>
  );
}

export function StatusBar() {
  const [tick, setTick] = useState(0);
  const health = useResource(api.health, `health-${tick}`);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 15_000);
    return () => clearInterval(timer);
  }, []);

  const unreachable = health.error !== null;
  const h = unreachable ? null : health.data;
  const down = unreachable || (h !== null && (!h.trueforge || !h.mcp || !h.model));

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/90 backdrop-blur-[25px]">
      <div className="flex h-14 items-center gap-3 px-4 md:gap-6 md:px-8">
        <a href="#/" className="flex items-center gap-2 text-[17px] text-text lg:hidden">
          <img src="/favicon.svg" alt="" className="size-5" />
          Taxwise
        </a>
        <span className="flex-1" />
        <div aria-label="System status" className="flex items-center gap-4">
          <SystemState ready={!down && h !== null} checking={!unreachable && h === null} />
          {h?.model && <span className="border-l border-line pl-4 text-sm text-hushed max-md:hidden">{prettyModel(h.model)}</span>}
        </div>
        {h?.trueforge && (
          <a href={h.trueforgeUrl} target="_blank" rel="noreferrer" className="btn min-h-9 max-sm:hidden">
            Open TrueForge
            <Icon name="external" size={14} />
          </a>
        )}
        <button type="button" className="btn btn-dark min-h-9" onClick={openNewCase}>
          <Icon name="add" />
          New case
        </button>
      </div>
      {down && (
        <p role="alert" className="border-t border-line bg-bad-soft px-4 py-2 text-center text-sm text-bad">
          {unreachable ? "Taxwise is not reachable." : "Part of Taxwise is not running."} Run <code className="figure">npm start</code> in the project folder, then wait for “Taxwise is ready”.
        </p>
      )}
    </header>
  );
}
