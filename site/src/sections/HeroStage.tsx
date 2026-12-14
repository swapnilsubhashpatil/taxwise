import { useEffect, useRef, useState, type ReactNode } from "react";
import { useInView, useReducedMotion, useTyping } from "../hooks";
import { Icon } from "../icons";
import { CASE } from "../product/caseData";
import { DecisionCard } from "../product/DecisionCard";
import { Frame } from "../product/Frame";
import { TaskPanel } from "../product/TaskPanel";

const STEPS: [string, string][] = [
  ["load_case", "Reading 5 case files"],
  ["reconcile_tds", "Matching TDS by quarter"],
  ["reconcile_income", "Checking income against AIS"],
  ["replay_intimation", "Replaying the intimation"],
  ["decide_actions", "Choosing the remedy"],
];

const MESSAGE =
  "Form 16 shows ₹1,17,000 deducted. Form 26AS credits only ₹87,750, so the Q4 TDS of ₹29,250 is missing. Your employer did not deposit it, so this demand is not yours to pay.";

const TYPING_PHASE = STEPS.length + 1;
const DONE_PHASE = TYPING_PHASE + 1;
const TICK = 800;

function useTimeline() {
  const stage = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const visible = useInView(stage, true);
  const [phase, setPhase] = useState(0);
  const current = reduced ? DONE_PHASE : phase;
  const { typed, done } = useTyping(MESSAGE, current >= TYPING_PHASE && !reduced, 22);

  useEffect(() => {
    if (reduced || !visible || phase >= TYPING_PHASE) return;
    const timer = window.setTimeout(() => setPhase((p) => p + 1), phase === 0 ? 500 : TICK);
    return () => window.clearTimeout(timer);
  }, [reduced, visible, phase]);

  useEffect(() => {
    if (!done || phase !== TYPING_PHASE) return;
    const timer = window.setTimeout(() => setPhase(DONE_PHASE), 300);
    return () => window.clearTimeout(timer);
  }, [done, phase]);

  return { stage, phase: current, text: reduced ? MESSAGE : typed, typing: current === TYPING_PHASE };
}

function Reveal({ show, className = "", children }: { show: boolean; className?: string; children: ReactNode }) {
  return show ? <div className={`reveal ${className}`}>{children}</div> : null;
}

function StepRow({ tool, label, state }: { tool: string; label: string; state: "running" | "done" }) {
  return (
    <li className="reveal flex h-8 items-center justify-between gap-4 text-[13px]">
      <span className="num shrink-0 text-ink">{tool}</span>
      {state === "done" ? (
        <span className="flex min-w-0 items-center gap-1.5 text-hushed">
          <Icon name="check" size={12} className="shrink-0 text-good" />
          <span className="truncate">{label}</span>
        </span>
      ) : (
        <span className="shimmer truncate">{label}…</span>
      )}
    </li>
  );
}

function Bar({ label, fill, missing = false }: { label: string; fill: number; missing?: boolean }) {
  return (
    <div className="grid grid-cols-[22px_1fr_auto] items-center gap-2 text-[10px] text-hushed">
      <span>{label}</span>
      <span className="h-1 overflow-hidden rounded-full bg-frame">
        <span className="block h-full rounded-full bg-info" style={{ width: `${fill}%` }} />
      </span>
      <span className={`num ${missing ? "text-bad" : ""}`}>{missing ? "missing" : "29,250"}</span>
    </div>
  );
}

function Line({ left, right, tone = "text-ink" }: { left: string; right: string; tone?: string }) {
  return (
    <p className="flex justify-between gap-3 text-[10px] leading-4 text-hushed">
      {left}
      <span className={`num ${tone}`}>{right}</span>
    </p>
  );
}

export function HeroStage() {
  const { stage, phase, text, typing } = useTimeline();

  return (
    <div ref={stage} className="relative mt-12 h-[560px] overflow-hidden rounded-xl border border-line bg-frame md:h-[600px] lg:mt-12 lg:h-[640px]">
      <div aria-hidden className="dots absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,#000_20%,transparent_70%)]" />

      <Frame
        title="taxwise-desk, employer-default"
        label="Taxwise answering the employer-default case in TrueForge"
        className="absolute top-6 right-4 -bottom-px left-4 rounded-b-none md:top-10 md:right-auto md:left-1/2 md:w-[520px] md:-translate-x-1/2"
      >
        <div className="flex flex-col gap-4 p-4 md:p-5">
          <p className="reveal ml-auto max-w-[22rem] rounded-xl bg-frame px-4 py-2.5 text-sm text-ink">{CASE.question}</p>
          <ol aria-label="Agent steps" className="min-h-8 divide-y divide-line border-y border-line">
            {STEPS.slice(0, Math.min(phase, STEPS.length)).map(([tool, label], i) => (
              <StepRow key={tool} tool={tool} label={label} state={i + 1 < phase ? "done" : "running"} />
            ))}
          </ol>
          {phase >= STEPS.length + 1 && <p className={`text-sm text-ink ${typing ? "caret" : ""}`}>{text}</p>}
          <Reveal show={phase >= DONE_PHASE}>
            <DecisionCard flash />
          </Reveal>
        </div>
      </Frame>

      <div aria-hidden className="hidden lg:block">
        <Reveal show={phase >= 1} className="absolute top-14 left-[6%] w-[230px]">
          <TaskPanel title="Reading Form 26AS">
            <div className="space-y-1">
              <Line left="Part A, Acme Analytics" right="TAN MUMA12345B" tone="text-hushed" />
              <Line left="Q1 to Q3 credited" right="₹87,750" />
              <Line left="Q4" right="no entry" tone="text-bad" />
            </div>
          </TaskPanel>
        </Reveal>
        <Reveal show={phase >= 2} className="absolute top-[260px] left-[3%] w-[250px]">
          <TaskPanel title="Matching TDS Q1–Q4">
            <div className="space-y-1.5">
              <Bar label="Q1" fill={100} />
              <Bar label="Q2" fill={100} />
              <Bar label="Q3" fill={100} />
              <Bar label="Q4" fill={0} missing />
            </div>
          </TaskPanel>
        </Reveal>
        <Reveal show={phase >= 3} className="absolute top-12 right-[5%] w-[240px]">
          <TaskPanel title="Q4 TDS ₹29,250 not deposited">
            <div className="space-y-1">
              <Line left="form16-acme.txt#L12" right="₹29,250" />
              <Line left="26as.txt" right="missing" tone="text-bad" />
            </div>
          </TaskPanel>
        </Reveal>
        <Reveal show={phase >= 5} className="absolute top-[230px] right-[3%] w-[230px]">
          <TaskPanel title="Checking s.205">
            <p className="text-[10px] leading-4 text-hushed">Tax deducted from your salary can’t be demanded from you again.</p>
          </TaskPanel>
        </Reveal>
        <Reveal show={phase >= DONE_PHASE} className="absolute top-[390px] right-[6%] w-[250px]">
          <TaskPanel title="Awaiting your approval">
            <p className="num text-[11px] text-ink">respond_outstanding_demand</p>
            <Line left="DISAGREE" right="₹33,060" />
            <div className="mt-2.5 flex gap-1.5">
              <span className="rounded bg-accent px-2 py-1 text-[10px] text-ink">Approve once</span>
              <span className="rounded bg-frame px-2 py-1 text-[10px] text-ink">Deny</span>
            </div>
          </TaskPanel>
        </Reveal>
        <Reveal show={phase >= 4} className="absolute bottom-16 left-[8%] w-[220px]">
          <TaskPanel title="Replaying intimation">
            <div className="space-y-1">
              <Line left="TDS allowed by CPC" right="₹87,750" />
              <Line left="Amount payable" right="₹33,060" />
            </div>
          </TaskPanel>
        </Reveal>
      </div>
    </div>
  );
}
