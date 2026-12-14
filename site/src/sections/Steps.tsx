import { useRef, useState, type KeyboardEvent } from "react";
import { Container, Kicker, Section, Title } from "../components/Layout";
import { useInView, useReducedMotion } from "../hooks";
import { CaseFiles } from "../product/CaseFiles";
import { DecisionRule } from "../product/DecisionRule";
import { Frame } from "../product/Frame";
import { QuarterTable } from "../product/QuarterTable";
import { StepList } from "../product/StepList";

const STAGES = [
  { id: "read", title: "Read every file.", body: "Opens the notice, your return, Form 16, 26AS and AIS, and checks the PAN on each.", frame: "load_case", view: CaseFiles },
  { id: "explain", title: "Explain each difference.", body: "Your employer deducted ₹29,250 in Q4 and never deposited it.", frame: "reconcile_tds", view: QuarterTable },
  { id: "decide", title: "Decide with a fixed rule.", body: "Row D3 of the decision table picks the remedy. The demand is not yours to pay.", frame: "decide_actions", view: DecisionRule },
  { id: "act", title: "Act once you approve.", body: "Each step waits for your approval. The rectification waits for 26AS.", frame: "Plan, three steps", view: StepList },
];

export function Steps() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const visible = useInView(list);
  const reduced = useReducedMotion();
  const stage = STAGES[active];
  const View = stage.view;
  const advance = () => setActive((i) => (i + 1) % STAGES.length);

  const onKey = (event: KeyboardEvent) => {
    const step = event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : event.key === "ArrowUp" || event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = (active + step + STAGES.length) % STAGES.length;
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <Section id="steps" labelledBy="steps-title">
      <Container>
        <div className="text-center">
          <Kicker>How Taxwise works a notice</Kicker>
          <Title id="steps-title" claim="Read. Explain. Decide. Act." className="mx-auto max-w-[960px]" />
        </div>
        <div className="mt-10 grid grid-cols-1 gap-10 md:mt-12 lg:mt-16 lg:grid-cols-12 lg:items-center lg:gap-6">
          <div ref={list} role="tablist" aria-label="Steps of a case" aria-orientation="vertical" onKeyDown={onKey} className="lg:col-span-4 lg:col-start-2">
            {STAGES.map((s, i) => {
              const selected = i === active;
              return (
                <button
                  key={s.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  role="tab"
                  id={`step-${s.id}`}
                  aria-selected={selected}
                  aria-controls={`step-panel-${s.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={`relative block w-full border-b border-line py-5 text-left transition-opacity duration-300 ${selected ? "" : "opacity-25 hover:opacity-60"}`}
                >
                  <span className="body-xl block text-ink">{s.title}</span>
                  {selected && <span className="reveal mt-2 block max-w-[420px] text-hushed">{s.body}</span>}
                  {selected && !reduced && (
                    <span
                      aria-hidden
                      onAnimationEnd={advance}
                      style={{ animationPlayState: visible ? "running" : "paused" }}
                      className="progress absolute -bottom-px left-0 h-px w-full bg-ink"
                    />
                  )}
                </button>
              );
            })}
          </div>
          <div
            role="tabpanel"
            id={`step-panel-${stage.id}`}
            aria-labelledby={`step-${stage.id}`}
            className="relative h-[440px] overflow-hidden rounded-xl bg-frame md:h-[520px] lg:col-span-6 lg:h-[560px]"
          >
            <div key={stage.id} className="reveal absolute top-8 -right-px -bottom-px left-8 md:top-10 md:left-10">
              <Frame title={stage.frame} className="h-full rounded-r-none rounded-b-none">
                <View />
              </Frame>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
