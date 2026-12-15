import { useEffect, useRef } from "react";
import { cx } from "../../lib/format.ts";
import type { SourceRef } from "../../lib/refs.ts";

const FILE_LABEL: Record<string, string> = {
  "itr.json": "Your return",
  "26as.txt": "Form 26AS",
  "ais.csv": "AIS",
  "intimation.txt": "Notice (143(1))",
  "nudge.txt": "Message from the department",
};

const labelFor = (name: string) => FILE_LABEL[name] ?? (name.startsWith("form16") ? `Form 16, ${name.replace(/^form16-|\.txt$/g, "")}` : name);

interface Props {
  files: { name: string; text: string }[];
  focus: SourceRef | null;
  onPick: (file: string) => void;
}

export function SourceViewer({ files, focus, onPick }: Props) {
  const active = files.find((f) => f.name === focus?.file) ?? files[0];
  const lineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    lineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focus?.file, focus?.line]);

  if (!active) return <p className="text-base text-hushed">This case has no documents.</p>;
  const lines = active.text.replace(/\r/g, "").split("\n");

  return (
    <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)]">
      <ul aria-label="Documents" className="flex gap-1 overflow-x-auto md:flex-col">
        {files.map((f) => (
          <li key={f.name}>
            <button
              type="button"
              aria-pressed={f.name === active.name}
              onClick={() => onPick(f.name)}
              className={cx("w-full rounded-button px-3 py-2 text-left text-sm whitespace-nowrap", f.name === active.name ? "border border-ink-700 bg-frame text-text" : "border border-line bg-white text-hushed hover:border-line-input hover:text-text")}
            >
              {labelFor(f.name)}
              <span className="figure block text-xs text-hushed">{f.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <div aria-label={labelFor(active.name)} role="region" tabIndex={0} className="figure max-h-[560px] overflow-auto rounded-card border border-line bg-frame py-3 text-xs leading-5">
        {lines.map((line, i) => {
          const hit = focus?.file === active.name && focus.line === i + 1;
          return (
            <div key={i} ref={hit ? lineRef : undefined} className={cx("flex", hit && "bg-accent-soft")}>
              <span className="w-12 shrink-0 pr-3 text-right text-hushed select-none">{i + 1}</span>
              <span className="pr-4 whitespace-pre text-text">{line || " "}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
