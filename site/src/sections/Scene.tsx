import { useRef, type CSSProperties } from "react";
import { Container } from "../components/Layout";
import { useMedia, useReducedMotion, useScrollProgress } from "../hooks";
import { DecisionCard } from "../product/DecisionCard";
import { Frame } from "../product/Frame";
import { QuarterTable } from "../product/QuarterTable";
import { StepList } from "../product/StepList";
import { PIECES, Threads } from "./ScenePieces";

const clamp = (n: number) => Math.min(1, Math.max(0, n));
const span = (p: number, from: number, to: number) => clamp((p - from) / (to - from));

const CHAOS = { claim: "Five files that disagree.", rest: "The demand says ₹33,060. None of the files says why." };
const ORDER = { claim: "One answer, with every source.", rest: "Q4 TDS of ₹29,250 was never deposited. The demand isn’t yours." };

function Heading({ id, copy, style }: { id?: string; copy: typeof CHAOS; style?: CSSProperties }) {
  return (
    <div style={style} className="mx-auto max-w-[960px] text-center">
      <h2 id={id} className="headline-l text-ink">
        {copy.claim}
      </h2>
      <p className="mt-5 text-hushed lg:mt-6">{copy.rest}</p>
    </div>
  );
}

function Answer({ at = () => undefined }: { at?: (i: number) => CSSProperties | undefined }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <div style={at(0)}>
          <Frame title="reconcile_tds: employer-default" label="TDS by quarter: Q4 is missing from Form 26AS">
            <QuarterTable />
          </Frame>
        </div>
        <div style={at(1)}>
          <DecisionCard />
        </div>
      </div>
      <div style={at(2)} className="lg:col-span-5">
        <Frame title="Plan, three steps" label="The plan: email the employer, disagree with the demand, rectify later">
          <StepList />
        </Frame>
      </div>
    </div>
  );
}

function Pinned() {
  const track = useRef<HTMLDivElement>(null);
  const p = useScrollProgress(track);
  const exit = span(p, 0.2, 0.5);
  const enter = (i: number): CSSProperties => {
    const t = span(p, 0.45 + i * 0.08, 0.65 + i * 0.08);
    return { opacity: t, transform: `translateY(${(1 - t) * 32}px)`, filter: `blur(${(1 - t) * 6}px)` };
  };

  return (
    <div ref={track} className="relative h-[320vh]">
      <div className="sticky top-[62px] flex h-[calc(100dvh-62px)] flex-col overflow-hidden pt-10 xl:pt-14">
        <Container className="relative">
          <Heading id="story-title" copy={CHAOS} style={{ opacity: 1 - span(p, 0.28, 0.4) }} />
          <div className="absolute inset-x-0 top-0" aria-hidden={p < 0.4}>
            <Heading copy={ORDER} style={{ opacity: span(p, 0.42, 0.54) }} />
          </div>
        </Container>
        <Container className="relative mt-10 min-h-0 flex-1 xl:mt-14">
          <div aria-hidden className="absolute inset-0 mx-auto max-w-[1200px]" style={{ opacity: 1 - exit, visibility: exit >= 1 ? "hidden" : "visible" }}>
            <Threads />
            {PIECES.map((piece) => (
              <div
                key={piece.id}
                className={`absolute ${piece.at}`}
                style={{ transform: `translate(${piece.drift[0] * exit}px, ${piece.drift[1] * exit}px) rotate(${(piece.drift[0] / 60) * (1 - exit)}deg)` }}
              >
                {piece.node}
              </div>
            ))}
          </div>
          <div className="relative mx-auto max-w-[1200px]" style={{ visibility: p < 0.4 ? "hidden" : "visible" }}>
            <Answer at={enter} />
          </div>
        </Container>
      </div>
    </div>
  );
}

function Stacked() {
  return (
    <Container>
      <Heading id="story-title" copy={CHAOS} />
      <ul className="mt-10 grid gap-4 sm:grid-cols-2">
        {PIECES.slice(0, 5).map((piece) => (
          <li key={piece.id}>{piece.node}</li>
        ))}
      </ul>
      <div className="mt-20">
        <Heading copy={ORDER} />
      </div>
      <div className="mt-10">
        <Answer />
      </div>
    </Container>
  );
}

export function Scene() {
  const roomy = useMedia("(min-width: 992px) and (min-height: 760px)");
  const reduced = useReducedMotion();
  return (
    <section id="story" aria-labelledby="story-title" className="mt-20 md:mt-24 lg:mt-32">
      {roomy && !reduced ? <Pinned /> : <Stacked />}
    </section>
  );
}
