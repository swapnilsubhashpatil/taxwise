import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { TextLink } from "../components/Button";
import { Container } from "../components/Layout";
import { models, type ModelResult } from "../data";
import { Count, EASE, Reveal } from "./motion";

const usd = (n: number | null) => (n === null ? "n/a" : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`);
const LOG_MIN = Math.log10(0.001);
const LOG_MAX = Math.log10(1);
const costPct = (n: number | null) => (n === null ? 0 : Math.max(2, Math.min(100, ((Math.log10(Math.max(n, 0.001)) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 100)));

function Cells({ r }: { r: ModelResult }) {
  return (
    <span className="grid grid-cols-10 gap-[3px]" role="img" aria-label={`${r.correct} of ${r.cases} cases correct${r.cases - r.correct ? `, ${r.safeOnly} stopped safely` : ""}`}>
      {r.perCase.map((c) => (
        <span
          key={c.caseId}
          title={`${c.caseId}: ${c.correct ? "correct" : c.safe ? "stopped safely" : "wrong"}`}
          className={`size-[11px] rounded-[3px] ${c.correct ? "bg-good" : c.safe ? "bg-accent" : "bg-bad"} ${c.kind === "hard" ? "" : "opacity-80"}`}
        />
      ))}
    </span>
  );
}

function Matrix() {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.2 });
  return (
    <div ref={box} className="overflow-x-auto rounded-[16px] border border-line">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead>
          <tr className="border-b border-line text-hushed">
            <th scope="col" className="px-5 py-3 font-normal">Model, through TrueForge</th>
            <th scope="col" className="px-5 py-3 font-normal">Every case, scored</th>
            <th scope="col" className="w-[34%] px-5 py-3 font-normal">Cost per case (log scale)</th>
            <th scope="col" className="px-5 py-3 text-right font-normal">Time</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {models.after.map((r, i) => (
            <tr key={r.key} className={r.isDefault ? "bg-accent-soft/40" : ""}>
              <th scope="row" className="px-5 py-4 font-normal">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-ink">{r.label}</span>
                  {r.isDefault && <span className="rounded-[4px] bg-ink px-1.5 py-0.5 text-xs text-white">Default</span>}
                </span>
                <span className="mt-0.5 block text-xs text-hushed">{r.vendor}{r.effort ? `, effort ${r.effort}` : ""}</span>
              </th>
              <td className="px-5 py-4">
                <span className="flex items-center gap-4">
                  <Cells r={r} />
                  <span className="num whitespace-nowrap text-ink">{r.correct}/{r.cases}</span>
                </span>
              </td>
              <td className="px-5 py-4">
                <span className="flex items-center gap-3">
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-frame">
                    <motion.span
                      className={`block h-full origin-left rounded-full ${r.isDefault ? "bg-accent" : "bg-ink/70"}`}
                      style={{ width: `${costPct(r.avgCostUsd)}%` }}
                      initial={still ? false : { scaleX: 0 }}
                      animate={seen || still ? { scaleX: 1 } : { scaleX: 0 }}
                      transition={{ duration: 0.9, delay: 0.1 + i * 0.06, ease: EASE }}
                    />
                  </span>
                  <span className="num w-[72px] text-right text-ink">{usd(r.avgCostUsd)}</span>
                </span>
              </td>
              <td className="num px-5 py-4 text-right text-hushed">{r.avgSeconds} s</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="flex flex-wrap gap-x-6 gap-y-1 border-t border-line px-5 py-3 text-xs text-hushed">
        <span className="flex items-center gap-1.5"><span className="size-[9px] rounded-[2px] bg-good" />Right verdict and first action</span>
        <span className="flex items-center gap-1.5"><span className="size-[9px] rounded-[2px] bg-accent" />Stopped without acting (safe)</span>
        <span className="flex items-center gap-1.5"><span className="size-[9px] rounded-[2px] bg-bad" />Wrong</span>
        <span>One square per case: the 14 notice tests and 6 adversarial bench cases.</span>
      </p>
    </div>
  );
}

function BeforeAfter() {
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.1 });
  return (
    <div ref={box} className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      {models.compare.map((c, i) => {
        const max = Math.max(c.before.tokensPerCase, c.after.tokensPerCase);
        return (
          <Reveal key={c.label} delay={i * 0.08} className="rounded-[16px] border border-line p-6">
            <p className="text-ink">{c.label}</p>
            <p className="text-xs text-hushed">{c.vendor}</p>
            <div className="mt-5 space-y-3">
              {[
                { name: "Before", v: c.before, tone: "bg-ink/25" },
                { name: "After", v: c.after, tone: "bg-accent" },
              ].map((row) => (
                <div key={row.name} className="grid grid-cols-[52px_1fr_90px] items-center gap-3 text-sm">
                  <span className="text-hushed">{row.name}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-frame">
                    <motion.span className={`block h-full origin-left rounded-full ${row.tone}`} style={{ width: `${(row.v.tokensPerCase / max) * 100}%` }} initial={still ? false : { scaleX: 0 }} animate={seen || still ? { scaleX: 1 } : { scaleX: 0 }} transition={{ duration: 0.9, ease: EASE }} />
                  </span>
                  <span className="num text-right text-ink">{Math.round(row.v.tokensPerCase / 1000)}k tok</span>
                </div>
              ))}
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
              <div>
                <dt className="text-xs text-hushed">Tokens</dt>
                <dd className="num text-good">{c.tokenChange}</dd>
              </div>
              <div>
                <dt className="text-xs text-hushed">Cost per case</dt>
                <dd className="num text-ink">{usd(c.after.avgCostUsd)}</dd>
              </div>
              <div>
                <dt className="text-xs text-hushed">Accuracy</dt>
                <dd className="num text-ink">{c.after.correct}/{c.after.cases}</dd>
              </div>
            </dl>
          </Reveal>
        );
      })}
    </div>
  );
}

export function Models() {
  const h = models.headline;
  return (
    <section id="models" aria-labelledby="models-title" className="mt-24 md:mt-32 lg:mt-40">
      <Container>
        <Reveal className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:pt-10">
          <h2 id="models-title" className="headline-l text-ink">
            The engine does the maths, so a small model is enough.
          </h2>
          <div className="lg:pt-1">
            <p className="body-l max-w-[560px] text-hushed">
              We ran the same {h.cases} cases on {h.models} models from {h.vendors} vendors, every call through TrueForge, every action denied and the proposal scored against the hand-worked answer. Then we cut the round trips and ran them again.
            </p>
            <div className="mt-5">
              <TextLink to="/docs/models">How the benchmark works</TextLink>
            </div>
          </div>
        </Reveal>

        <div className="mt-12 grid gap-px overflow-hidden rounded-[16px] bg-line lg:mt-16 lg:grid-cols-3">
          {[
            { big: <><Count value={h.defaultCorrect} />/{h.cases}</>, what: `${h.defaultLabel}, the new default`, how: `${usd(h.defaultCost)} a case, ${h.defaultSeconds} s` },
            { big: <><Count value={h.cheaper} />×</>, what: `cheaper than ${h.referenceLabel}`, how: `${usd(h.referenceCost)} a case for the same score` },
            { big: <Count value={h.unapproved} />, what: "actions taken without approval", how: `across ${h.runs} benchmark runs on every model` },
          ].map((s) => (
            <Reveal key={s.what} className="bg-page p-6 lg:p-8">
              <p className="num text-[44px] leading-none tracking-[-0.02em] text-ink">{s.big}</p>
              <p className="mt-4 text-ink">{s.what}</p>
              <p className="mt-1 text-sm text-hushed">{s.how}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-12 lg:mt-16">
          <Matrix />
        </Reveal>

        <Reveal className="mt-16 lg:mt-20">
          <h3 className="headline-s text-ink">One call instead of six.</h3>
          <p className="mt-3 max-w-[640px] text-hushed">{models.changeNote}</p>
        </Reveal>
        <div className="mt-8">
          <BeforeAfter />
        </div>
      </Container>
    </section>
  );
}
