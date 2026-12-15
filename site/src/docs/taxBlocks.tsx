import type { ReactNode } from "react";
import { Icon } from "../icons";

export function Remedy({ name, provision, when, deadline, cost, tool, children }: { name: string; provision: string; when: string; deadline: string; cost: string; tool: string; children?: ReactNode }) {
  return (
    <article className="grid gap-x-8 gap-y-4 border-t border-line py-8 first:border-t-0 first:pt-2 md:grid-cols-[180px_1fr]">
      <header>
        <h3 className="headline-xs text-ink">{name}</h3>
        <p className="num mt-2 text-[13px] text-hushed">{provision}</p>
      </header>
      <div>
        <p className="leading-[26px] text-ink/80">{when}</p>
        {children}
        <dl className="mt-5 grid gap-px overflow-hidden rounded-[12px] bg-line text-sm sm:grid-cols-3">
          {[
            ["Deadline", deadline],
            ["Cost", cost],
            ["Taxwise tool", tool],
          ].map(([k, v]) => (
            <div key={k} className="bg-frame px-4 py-3">
              <dt className="text-hushed">{k}</dt>
              <dd className={`mt-1 text-ink ${k === "Taxwise tool" ? "num text-[13px] break-all" : ""}`}>{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </article>
  );
}

export function StepChain({ steps, empty = "No action" }: { steps: string[]; empty?: string }) {
  if (!steps.length) return <span className="text-sm text-hushed">{empty}</span>;
  return (
    <ol className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
      {steps.map((step, i) => (
        <li key={step} className="flex items-center gap-1.5">
          <span className="rounded-[8px] border border-line bg-page px-2.5 py-1 text-[13px] text-ink">{step}</span>
          {i < steps.length - 1 && <Icon name="arrow" size={13} className="text-faint" />}
        </li>
      ))}
    </ol>
  );
}

export function DecisionRows({ rows }: { rows: { row: string; when: string; steps: string[]; law: string; stop?: boolean }[] }) {
  return (
    <ol className="my-8 divide-y divide-line border-y border-line">
      {rows.map((r) => (
        <li key={r.row} className="grid gap-3 py-5 sm:grid-cols-[64px_1fr]">
          <span className={`num inline-flex h-8 w-12 items-center justify-center rounded-[8px] text-sm ${r.stop ? "bg-bad-soft text-bad" : "bg-frame text-ink"}`}>{r.row}</span>
          <div>
            <p className="leading-[24px] text-ink">{r.when}</p>
            <div className="mt-3">
              <StepChain steps={r.steps} empty={r.stop ? "Stop. Nothing is drafted" : "No action"} />
            </div>
            <p className="mt-3 text-sm text-hushed">{r.law}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Gate({ checks }: { checks: { ask: string; yes: string }[] }) {
  return (
    <ol className="my-8 space-y-3">
      {checks.map((c, i) => (
        <li key={c.ask} className="grid grid-cols-[32px_1fr] gap-4">
          <span className="num inline-flex size-8 items-center justify-center rounded-full bg-ink text-sm text-white">{i + 1}</span>
          <div className="rounded-[12px] border border-line px-4 py-3">
            <p className="text-ink">{c.ask}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-hushed">
              <Icon name="arrow" size={13} />
              {c.yes}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function SlabBar({ slabs, max }: { slabs: { from: number; to: number; rate: number }[]; max: number }) {
  const lakh = (n: number) => `₹${n / 100000}L`;
  return (
    <figure className="my-8">
      <div className="flex h-24 items-end gap-px overflow-hidden rounded-[12px] bg-line">
        {slabs.map((s) => (
          <div key={s.from} className="flex h-full flex-col justify-end bg-frame" style={{ width: `${((Math.min(s.to, max) - s.from) / max) * 100}%` }}>
            <div className="flex items-start justify-center bg-ink/80 pt-1.5 text-[12px] text-white" style={{ height: `${Math.max(26, 26 + s.rate * 220)}%` }}>
              {s.rate * 100}%
            </div>
          </div>
        ))}
      </div>
      <div className="num mt-2 flex text-[12px] text-hushed">
        {slabs.map((s) => (
          <span key={s.from} style={{ width: `${((Math.min(s.to, max) - s.from) / max) * 100}%` }}>
            {lakh(s.from)}
          </span>
        ))}
      </div>
    </figure>
  );
}

export function Timeline({ items }: { items: { date: string; title: string; detail: string; cost?: string; tone?: "good" | "warn" | "bad" }[] }) {
  const tone = { good: "border-good", warn: "border-accent", bad: "border-bad" };
  return (
    <ol className="my-8 space-y-2">
      {items.map((it) => (
        <li key={it.date + it.title} className={`border-l-2 py-2 pl-5 ${tone[it.tone ?? "good"]}`}>
          <p className="num text-sm text-hushed">{it.date}</p>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="text-ink">{it.title}</p>
            {it.cost && <p className="num text-ink">{it.cost}</p>}
          </div>
          <p className="mt-1 text-sm leading-[22px] text-hushed">{it.detail}</p>
        </li>
      ))}
    </ol>
  );
}

export function Formula({ name, rule, example }: { name: string; rule: ReactNode; example: string }) {
  return (
    <div className="grid gap-2 border-t border-line py-5 first:border-t-0 sm:grid-cols-[150px_1fr] sm:gap-6">
      <p className="num text-ink">{name}</p>
      <div>
        <p className="leading-[24px] text-ink/80">{rule}</p>
        <p className="num mt-2 rounded-[8px] bg-frame px-3 py-2 text-[13px] text-ink">{example}</p>
      </div>
    </div>
  );
}
