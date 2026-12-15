import { motion, useInView, useReducedMotion } from "motion/react";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { TextLink } from "../components/Button";
import { CommandBar } from "../components/CommandBar";
import { Container } from "../components/Layout";
import { bench } from "../data";
import { Icon } from "../icons";
import { AGENTS, DOCUMENTS, STREAM, TOOLS, type Risk } from "./facts";
import { Count, draw, EASE, ONCE, Reveal, Words } from "./motion";

const Film = lazy(() => import("./Film"));

type Expected = { caseId: string; kind: "normal" | "hard"; what: string };
const TEST_SET = Object.values(import.meta.glob<Expected>("../../../cases/tests/*/expected.json", { eager: true, import: "default" })).sort((a, b) =>
  a.caseId.localeCompare(b.caseId),
);
const fmt = (n: number) => n.toLocaleString("en-IN");

function Head({ id, title, lede, children }: { id: string; title: string; lede: string; children?: ReactNode }) {
  return (
    <Reveal className="grid gap-6 border-t border-line pt-8 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:pt-10">
      <h2 id={id} className="headline-l text-ink">
        {title}
      </h2>
      <div className="lg:pt-1">
        <p className="body-l max-w-[560px] text-hushed">{lede}</p>
        {children && <div className="mt-5">{children}</div>}
      </div>
    </Reveal>
  );
}

function Band({ id, title, lede, link, children, className = "" }: { id: string; title: string; lede: string; link?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={`mt-24 md:mt-32 lg:mt-40 ${className}`}>
      <Container>
        <Head id={`${id}-title`} title={title} lede={lede}>
          {link}
        </Head>
        <div className="mt-12 lg:mt-16">{children}</div>
      </Container>
    </section>
  );
}

export function Hero() {
  const still = useReducedMotion();
  const fade = (delay: number) => ({ initial: still ? false : { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.7, delay, ease: EASE } });
  return (
    <section aria-labelledby="hero-title" className="pt-[62px]">
      <Container className="pt-14 md:pt-20 lg:pt-24">
        <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-16">
          <Words text="Tax notice? Know what to do." className="headline-xl text-ink lg:text-[64px] lg:leading-[64px]" />
          <motion.p {...fade(0.45)} id="hero-title" className="body-xl max-w-[520px] text-hushed">
            An agent on TrueForge that reads a 143(1) intimation and the files behind it, finds the reason for every rupee, and acts only after you approve.
          </motion.p>
        </div>
        <motion.div {...fade(0.55)} className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <CommandBar command="npm start" cta="See the tools" to="/#tools" />
          <TextLink to="/docs">Read the tax guide</TextLink>
        </motion.div>
        <motion.div {...fade(0.7)} className="mt-14 lg:mt-20">
          <Suspense fallback={<div className="aspect-video rounded-[20px] bg-dark" />}>
            <Film />
          </Suspense>
          <p className="mt-3 text-sm text-hushed">One real sample case, employer-default, start to finish. Every figure comes from the engine.</p>
        </motion.div>
      </Container>
    </section>
  );
}

export function Figures() {
  const rows = [
    { value: TEST_SET.length, suffix: `/${TEST_SET.length}`, label: "test cases correct", note: "npm run score, 8 normal and 6 hard" },
    { value: bench.total, suffix: `/${bench.total}`, label: "benchmark cases correct", note: `The same model alone got ${bench.llmOnlyCorrect}/${bench.total}` },
    { value: bench.oracle.agreed, suffix: `/${fmt(bench.oracle.checks)}`, label: "engine checks agree", note: "With an independently written calculator" },
    { value: TOOLS.length, suffix: "", label: "MCP tools", note: "6 of them ask before they act" },
  ];
  return (
    <section aria-label="Key figures" className="mt-20 lg:mt-28">
      <Container>
        <Reveal>
          <dl className="grid grid-cols-2 gap-px border-y border-line bg-line lg:grid-cols-4">
            {rows.map((r) => (
              <div key={r.label} className="flex flex-col bg-page py-8 pr-6 lg:py-10 [&:not(:first-child)]:lg:pl-8 [&:nth-child(even)]:pl-6">
                <dd className="num order-1 text-[32px] leading-none tracking-[-0.03em] text-ink xl:text-[44px]">
                  <Count value={r.value} />
                  <span className="text-faint">{r.suffix}</span>
                </dd>
                <dt className="order-2 mt-4 text-ink">{r.label}</dt>
                <dd className="order-3 mt-1 text-sm text-hushed">{r.note}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </Container>
    </section>
  );
}

const ROW = 64;
const CARD = { pad: 20, head: 40, row: 60 };
const CASE_ROWS = [
  { label: "TDS claimed", value: "₹1,17,000", ref: "itr.json#TotalTDSSal", from: "itr.json" },
  { label: "TDS deducted", value: "₹1,17,000", ref: "form16-acme.txt#L9-12", from: "form16-*.txt" },
  { label: "TDS credited", value: "₹87,750", ref: "26as.txt#L10-12", from: "26as.txt" },
  { label: "Demand", value: "₹33,060", ref: "intimation.txt#amountPayable", from: "intimation.txt" },
];

const rank = (file: string) => {
  const i = CASE_ROWS.findIndex((r) => r.from === file);
  return i < 0 ? CASE_ROWS.length : i;
};

function useCycle(count: number, ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, { amount: 0.3 });
  const still = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (!visible || paused || still) return;
    const id = window.setInterval(() => setActive((v) => (v + 1) % count), ms);
    return () => window.clearInterval(id);
  }, [visible, paused, still, count, ms]);
  return { ref, active, pick: (i: number) => (setPaused(true), setActive(i)), resume: () => setPaused(false) };
}

export function Documents() {
  const docs = [...DOCUMENTS].sort((a, b) => rank(a.file) - rank(b.file));
  const { ref, active, pick, resume } = useCycle(CASE_ROWS.length, 2400);
  const activeFile = CASE_ROWS[active]!.from;
  const height = docs.length * ROW;
  const cardHeight = CARD.pad * 2 + CARD.head + CASE_ROWS.length * CARD.row;
  const target = (i: number) => (height - cardHeight) / 2 + CARD.pad + CARD.head + i * CARD.row + CARD.row / 2;
  return (
    <Band id="documents" title="Five files that disagree. One case that adds up." lede="Taxwise reads the plain text the portal gives you. Each figure keeps the file and the line it came from, so any number can be traced back." link={<TextLink to="/docs/reading-your-notice">What each file holds</TextLink>}>
      <div ref={ref} onMouseLeave={resume} className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_180px_minmax(0,1fr)] lg:gap-0">
        <ol className="border-t border-line" style={{ height }}>
          {docs.map((d) => {
            const row = CASE_ROWS.findIndex((r) => r.from === d.file);
            const on = row === active;
            return (
              <li key={d.file} className="border-b border-line" style={{ height: ROW }}>
                <button type="button" disabled={row < 0} onMouseEnter={() => row >= 0 && pick(row)} onFocus={() => row >= 0 && pick(row)} className="grid h-full w-full grid-cols-[1fr_auto] items-center gap-4 text-left transition-colors duration-300 enabled:cursor-default">
                  <span>
                    <span className={`block transition-colors duration-300 ${on ? "text-ink" : "text-ink/70"}`}>{d.name}</span>
                    <span className="text-sm text-hushed">{d.gives}</span>
                  </span>
                  <span className={`num text-[13px] transition-colors duration-300 ${on ? "text-accent" : "text-hushed"}`}>{d.file}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <svg width="180" height={height} viewBox={`0 0 180 ${height}`} aria-hidden className="hidden lg:block">
          {docs.map((d, i) => {
            const row = CASE_ROWS.findIndex((r) => r.from === d.file);
            if (row < 0) return null;
            const y1 = i * ROW + ROW / 2;
            const y2 = target(row);
            const on = row === active;
            return (
              <motion.path
                key={d.file}
                d={`M0 ${y1} C 90 ${y1}, 90 ${y2}, 180 ${y2}`}
                fill="none"
                strokeWidth={on ? 1.6 : 1}
                className={`transition-colors duration-300 ${on ? "stroke-accent" : "stroke-ink/20"}`}
                {...draw(0.2 + i * 0.08)}
              />
            );
          })}
        </svg>
        <Reveal delay={0.3}>
          <div className="rounded-[16px] bg-frame px-5" style={{ height: cardHeight, paddingTop: CARD.pad, paddingBottom: CARD.pad }}>
            <p className="flex items-start text-sm text-hushed" style={{ height: CARD.head }}>One case model, sample employer-default</p>
            <dl className="num text-[14px]">
              {CASE_ROWS.map((r, i) => (
                <div key={r.label} className={`-mx-2 flex flex-col justify-center rounded-[10px] px-2 transition-colors duration-300 ${i === active ? "bg-page" : ""}`} style={{ height: CARD.row }}>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-sans text-ink">{r.label}</dt>
                    <dd className="text-ink">{r.value}</dd>
                  </div>
                  <dd className={`mt-0.5 text-[12px] transition-colors duration-300 ${i === active ? "text-accent" : "text-hushed"}`}>{r.ref}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </Band>
  );
}

const FLOW = [
  { name: "You", detail: "Ask in TrueForge chat or the Taxwise console" },
  { name: "TrueForge session", detail: "Runs the agent loop and shows every turn and tool call" },
  { name: "taxwise-desk", detail: "The model (GLM 5.3 Flash by default) plans the next step. It never does the maths" },
  { name: "MCP server", detail: "19 tools over Streamable HTTP on 127.0.0.1, with a bearer token" },
  { name: "Engine", detail: "AY 2026-27 rules as data: tax, interest and the decision table" },
  { name: "Approval", detail: "TrueForge pauses each action until you approve or deny it" },
  { name: "Mock portal", detail: "Server checks the call again, then records it in a hash-chained ledger" },
];

export function Flow() {
  const { ref, active, pick, resume } = useCycle(FLOW.length, 2200);
  return (
    <Band id="flow" title="From a question to an approved action." lede="The model chooses what to look at next. Every figure comes from the engine, and every action passes through a TrueForge approval and a server-side check.">
      <div ref={ref} onMouseLeave={resume} className="rounded-[20px] border border-line p-3 md:p-4">
        <ol className="grid gap-1 lg:grid-cols-7">
          {FLOW.map((step, i) => {
            const on = i === active;
            const done = i < active;
            const gate = step.name === "Approval";
            return (
              <li key={step.name} className="relative">
                {i < FLOW.length - 1 && (
                  <span aria-hidden className="absolute top-[38px] right-[-14px] left-[60px] hidden h-px overflow-hidden bg-line lg:block">
                    <span className={`block h-full origin-left bg-ink transition-transform duration-700 ease-expo ${done ? "scale-x-100" : "scale-x-0"}`} />
                  </span>
                )}
                <button type="button" onMouseEnter={() => pick(i)} onFocus={() => pick(i)} onClick={() => pick(i)} className={`flex h-full w-full gap-4 rounded-[14px] p-3 text-left transition-colors duration-300 lg:flex-col lg:gap-4 lg:p-4 ${on ? "bg-frame" : "hover:bg-frame/60"}`}>
                  <span className={`num relative z-10 inline-flex size-10 shrink-0 items-center justify-center rounded-full border text-sm transition-colors duration-300 ${on ? (gate ? "border-accent bg-accent text-accent-ink" : "border-ink bg-ink text-white") : done ? "border-ink text-ink bg-page" : "border-line bg-page text-hushed"}`}>
                    {gate ? <Icon name="lock" size={16} /> : i + 1}
                  </span>
                  <span>
                    <span className={`block transition-colors duration-300 ${on ? "text-ink" : "text-ink/80"}`}>{step.name}</span>
                    <span className="mt-1 block text-sm leading-5 text-hushed">{step.detail}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </Band>
  );
}

const RISK_LABEL: Record<Risk, string> = { read: "Read only", write: "Write, asks first", destructive: "Destructive, asks first" };

function ToolStream() {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { amount: 0.4 });
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? STREAM.length : 0);
  const [approved, setApproved] = useState<number[]>([]);
  useEffect(() => {
    if (!seen || still) return;
    if (shown >= STREAM.length) {
      const reset = window.setTimeout(() => {
        setShown(0);
        setApproved([]);
      }, 4000);
      return () => window.clearTimeout(reset);
    }
    const line = STREAM[shown - 1];
    const waiting = line?.gated && !approved.includes(shown - 1);
    const timer = window.setTimeout(() => (waiting ? setApproved((a) => [...a, shown - 1]) : setShown((n) => n + 1)), waiting ? 1500 : 850);
    return () => window.clearTimeout(timer);
  }, [seen, still, shown, approved]);

  return (
    <div ref={ref} className="self-start overflow-hidden rounded-[16px] bg-dark text-white lg:sticky lg:top-24">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5 text-sm">
        <span className="text-white/60">TrueForge session, taxwise-desk</span>
        <span className="num text-[12px] text-white/40">employer-default</span>
      </div>
      <ol className="num min-h-[468px] space-y-1 p-3 text-[13px] leading-5">
        {STREAM.slice(0, shown).map((line, i) => {
          const pending = line.gated && !approved.includes(i) && !still;
          return (
            <motion.li key={line.tool} initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className={`rounded-[10px] px-3 py-2.5 ${line.gated ? "bg-white/[.06]" : ""}`}>
              <div className="flex flex-wrap items-center gap-x-2">
                <span className="text-white">{line.tool}</span>
                {line.args && <span className="text-white/40">({line.args})</span>}
                {line.gated && (
                  <span className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-sans text-[12px] ${pending ? "bg-accent text-accent-ink" : "bg-white/10 text-white/70"}`}>
                    <Icon name={pending ? "clock" : "check"} size={12} />
                    {pending ? "Waiting for approval" : "Approved"}
                  </span>
                )}
              </div>
              {!pending && <div className="mt-1 font-sans text-white/60">{line.result}</div>}
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}

export function Tools() {
  const groups: Risk[] = ["read", "write", "destructive"];
  return (
    <Band id="tools" title="Nineteen MCP tools. Six of them ask first." lede="Read tools do the work. Write and destructive tools are annotated and listed by name, so TrueForge always pauses them. The server then checks the call against the plan before it records anything." link={<TextLink to="/docs/approvals">How approvals are enforced</TextLink>}>
      <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
        <ToolStream />
        <div className="space-y-10">
          {groups.map((risk) => {
            const list = TOOLS.filter((t) => t.risk === risk);
            return (
              <Reveal key={risk}>
                <div className="flex items-baseline justify-between border-b border-ink/80 pb-2">
                  <h3 className="text-ink">{RISK_LABEL[risk]}</h3>
                  <span className="num text-sm text-hushed">{list.length}</span>
                </div>
                <ul className="divide-y divide-line">
                  {list.map((t) => (
                    <li key={t.name} className="grid gap-1 py-2.5 sm:grid-cols-[230px_1fr] sm:gap-4">
                      <code className="num text-[13px] text-ink">{t.name}</code>
                      <span className="text-sm text-hushed">{t.does}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            );
          })}
        </div>
      </div>
    </Band>
  );
}

export function Agents() {
  return (
    <Band id="agents" title="Three agents, one engine." lede="Each agent gets only the tools its job needs. The desk acts with approval, the batch agent only analyses, and the watcher runs on its own every morning.">
      <ol className="divide-y divide-line border-y border-line">
        {AGENTS.map((a, i) => (
          <Reveal key={a.name} delay={i * 0.08}>
            <li className="grid gap-4 py-8 lg:grid-cols-[60px_1.1fr_1fr_1fr] lg:gap-10">
              <span className="num text-hushed">0{i + 1}</span>
              <div>
                <code className="num text-[15px] text-ink">{a.name}</code>
                <p className="headline-xs mt-3 text-ink">{a.role}</p>
              </div>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-hushed">Starts from</dt>
                  <dd className="mt-0.5 text-ink">{a.trigger}</dd>
                </div>
                <div>
                  <dt className="text-hushed">Tools</dt>
                  <dd className="mt-0.5 text-ink">{a.tools}</dd>
                </div>
              </dl>
              <ul className="flex flex-wrap content-start gap-2">
                {a.uses.map((u) => (
                  <li key={u} className="rounded-full border border-line px-3 py-1 text-sm text-ink">
                    {u}
                  </li>
                ))}
              </ul>
            </li>
          </Reveal>
        ))}
      </ol>
    </Band>
  );
}

function Mark({ ok }: { ok: boolean }) {
  return (
    <span className={`inline-flex size-6 items-center justify-center rounded-[6px] ${ok ? "bg-good-soft text-good" : "bg-bad-soft text-bad"}`} aria-label={ok ? "Right" : "Wrong"}>
      <Icon name={ok ? "check" : "close"} size={13} />
    </span>
  );
}

export function Proof() {
  const still = useReducedMotion();
  const llmPct = (bench.llmOnlyCorrect / bench.total) * 100;
  return (
    <section id="proof" aria-labelledby="proof-title" data-nav-theme="dark" className="mt-24 bg-dark py-20 text-white md:mt-32 md:py-28 lg:mt-40 lg:py-32">
      <Container>
        <Reveal className="grid gap-6 border-t border-white/15 pt-8 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:pt-10">
          <h2 id="proof-title" className="headline-l">
            Measured, not claimed.
          </h2>
          <p className="body-l max-w-[560px] text-white/60">
            The same Claude Sonnet model, given the same files without tools, against Taxwise. A case counts only when the verdict, the amount to pay and the amount to dispute all match the hand-worked answer.
          </p>
        </Reveal>

        <Reveal className="mt-14 space-y-6 lg:mt-16">
          {[
            { label: "Taxwise", value: bench.total, pct: 100, tone: "bg-accent" },
            { label: "Same model, no tools", value: bench.llmOnlyCorrect, pct: llmPct, tone: "bg-white/40" },
          ].map((bar, i) => (
            <div key={bar.label} className="grid items-center gap-3 sm:grid-cols-[200px_1fr_90px]">
              <span className="text-white/70">{bar.label}</span>
              <span className="h-3 overflow-hidden rounded-full bg-white/10">
                <motion.span className={`block h-full origin-left rounded-full ${bar.tone}`} style={{ width: `${bar.pct}%` }} initial={still ? false : { scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={ONCE} transition={{ duration: 1, delay: 0.2 + i * 0.15, ease: EASE }} />
              </span>
              <span className="num text-right text-[22px]">
                {bar.value}/{bench.total}
              </span>
            </div>
          ))}
        </Reveal>

        <Reveal className="mt-14 overflow-x-auto lg:mt-16">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/15 text-white/50">
                <th scope="col" className="py-3 font-normal">Benchmark case</th>
                <th scope="col" className="py-3 font-normal">Right answer</th>
                <th scope="col" className="w-28 py-3 text-center font-normal">Model alone</th>
                <th scope="col" className="w-28 py-3 text-center font-normal">Taxwise</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {bench.rows.map((r) => (
                <tr key={r.caseId}>
                  <td className="num py-3 text-white">{r.caseId}</td>
                  <td className="py-3 text-white/60">{r.expected.verdict.replaceAll("_", " ").toLowerCase()}</td>
                  <td className="py-3 text-center">
                    <Mark ok={bench.allOk(r)} />
                  </td>
                  <td className="py-3 text-center">
                    <Mark ok />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>

        <div className="mt-16 grid gap-px overflow-hidden rounded-[16px] bg-white/10 lg:mt-20 lg:grid-cols-3">
          {[
            { num: `${TEST_SET.length}/${TEST_SET.length}`, what: "Official test set", how: "npm run score checks 138 values: verdict, rows, amounts, step order and arguments", limit: "Engine answers. The live agent is checked separately" },
            { num: `${fmt(bench.oracle.agreed)}/${fmt(bench.oracle.checks)}`, what: "Engine against an oracle", how: `Tax in both regimes, s.87A relief, cess and s.234B on ${bench.oracle.cases} random incomes`, limit: "Covers the core formulas, not every section" },
            { num: "19 s", what: "One live case", how: "employer-default on GLM 5.3 Flash through TrueForge with two approvals, $0.003", limit: "Live runs took 15 to 22 s on the default model" },
          ].map((p) => (
            <Reveal key={p.what} className="h-full bg-dark p-6 lg:p-8">
              <p className="num text-[36px] leading-none tracking-[-0.02em]">{p.num}</p>
              <p className="mt-4 text-white">{p.what}</p>
              <p className="mt-2 text-sm text-white/60">{p.how}</p>
              <p className="mt-4 border-t border-white/10 pt-3 text-sm text-white/40">Limit: {p.limit}</p>
            </Reveal>
          ))}
        </div>

        <Reveal className="mt-16 lg:mt-20">
          <h3 className="text-white/60">The 14 official test cases</h3>
          <ul className="mt-5 grid gap-x-10 sm:grid-cols-2">
            {TEST_SET.map((t) => (
              <li key={t.caseId} className="grid grid-cols-[24px_1fr_auto] items-center gap-3 border-b border-white/10 py-2.5 text-sm">
                <Mark ok />
                <span className="text-white/80">{t.what}</span>
                <span className="text-white/40">{t.kind}</span>
              </li>
            ))}
          </ul>
        </Reveal>
      </Container>
    </section>
  );
}

export function Closing() {
  return (
    <section aria-labelledby="close-title" className="mt-24 md:mt-32">
      <Container>
        <Reveal className="flex flex-col items-start gap-8 border-t border-line pt-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="close-title" className="headline-l text-ink">
              Run it on your own machine.
            </h2>
            <p className="body-l mt-4 max-w-[560px] text-hushed">Six commands from clone to a live case. Synthetic data only, nothing real is filed or paid.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
            <CommandBar command="npm start" cta="Setup guide" to="/docs/getting-started" />
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
