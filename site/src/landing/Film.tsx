import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../icons";

const FPS = 30;
const SCENES = [90, 110, 150, 130, 150];
export const FILM_FRAMES = SCENES.reduce((a, b) => a + b, 0);
const FrameContext = createContext(0);
const useCurrentFrame = () => useContext(FrameContext);
const interpolate = (frame: number, [a, b]: [number, number], [from, to]: [number, number]) => from + (to - from) * Math.min(1, Math.max(0, (frame - a) / (b - a)));
const QUARTERS = [
  { q: "Q1", f16: 29250, as26: 29250 },
  { q: "Q2", f16: 29250, as26: 29250 },
  { q: "Q3", f16: 29250, as26: 29250 },
  { q: "Q4", f16: 29250, as26: 0 },
];
const FILES = ["intimation.txt", "itr.json", "form16-acme.txt", "26as.txt", "ais.csv"];
const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function useIn(at = 0) {
  const t = interpolate(useCurrentFrame(), [at, at + 22], [0, 1]);
  return 1 - (1 - t) ** 3;
}

function useOut(length: number) {
  return interpolate(useCurrentFrame(), [length - 10, length], [1, 0]);
}

function Rise({ at = 0, children, className = "" }: { at?: number; children: ReactNode; className?: string }) {
  const p = useIn(at);
  return (
    <div className={className} style={{ opacity: p, transform: `translateY(${(1 - p) * 28}px)` }}>
      {children}
    </div>
  );
}

function Scene({ length, children }: { length: number; children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center px-[120px]" style={{ opacity: useOut(length) }}>
      {children}
    </div>
  );
}

function Notice({ length }: { length: number }) {
  const frame = useCurrentFrame();
  const amount = Math.round(33060 * (1 - (1 - interpolate(frame, [20, 60], [0, 1])) ** 3));
  return (
    <Scene length={length}>
      <Rise className="text-[26px] text-white/60">Intimation u/s 143(1), AY 2026-27</Rise>
      <Rise at={8} className="mt-6 text-[76px] leading-none tracking-[-0.03em] text-white">
        Amount payable <span className="num text-accent">{inr(amount)}</span>
      </Rise>
      <Rise at={50} className="mt-8 text-[30px] text-white/60">
        Pay it? Dispute it? Fix the return?
      </Rise>
    </Scene>
  );
}

function Files({ length }: { length: number }) {
  return (
    <Scene length={length}>
      <Rise className="text-[44px] tracking-[-0.02em] text-white">Taxwise reads the files behind it.</Rise>
      <div className="mt-12 flex gap-5">
        {FILES.map((file, i) => (
          <Rise key={file} at={14 + i * 8}>
            <div className="flex h-[150px] w-[178px] flex-col justify-between rounded-[14px] border border-white/15 bg-white/[.04] p-5">
              <svg width="30" height="38" viewBox="0 0 34 42" className="text-white/50">
                <path d="M1.5 1.5h22l9 9v30h-31z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M23.5 1.5v9h9M7 20h20M7 26h20M7 32h12" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <span className="num text-[17px] text-white">{file}</span>
            </div>
          </Rise>
        ))}
      </div>
      <Rise at={70} className="mt-10 text-[26px] text-white/60">
        Every figure keeps the file and line it came from.
      </Rise>
    </Scene>
  );
}

function Mismatch({ length }: { length: number }) {
  const frame = useCurrentFrame();
  return (
    <Scene length={length}>
      <Rise className="text-[44px] tracking-[-0.02em] text-white">Form 16 against Form 26AS, quarter by quarter.</Rise>
      <div className="mt-12 grid w-[900px] grid-cols-4 gap-8">
        {QUARTERS.map((row, i) => {
          const grow = interpolate(frame, [20 + i * 10, 50 + i * 10], [0, 1]);
          const missing = row.as26 === 0;
          return (
            <div key={row.q} className="flex flex-col items-center">
              <div className="flex h-[220px] items-end gap-3">
                <div className="w-[52px] rounded-t-[6px] bg-white/70" style={{ height: 200 * grow }} />
                <div className={`w-[52px] rounded-t-[6px] ${missing ? "border-2 border-dashed border-accent" : "bg-white/30"}`} style={{ height: missing ? 200 * grow : 200 * grow * (row.as26 / row.f16) }} />
              </div>
              <span className="num mt-4 text-[22px] text-white">{row.q}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex gap-10 text-[20px] text-white/60">
        <span className="flex items-center gap-3"><i className="inline-block size-4 rounded-[3px] bg-white/70" />Form 16, deducted</span>
        <span className="flex items-center gap-3"><i className="inline-block size-4 rounded-[3px] bg-white/30" />Form 26AS, deposited</span>
      </div>
      <Rise at={80} className="mt-10 text-[32px] text-white">
        Q4: <span className="num text-accent">{inr(29250)}</span> deducted from salary, never deposited.
      </Rise>
    </Scene>
  );
}

function Decision({ length }: { length: number }) {
  const steps = ["Email the employer to correct its TDS return", "Disagree with the demand, s.205", "Rectify once 26AS shows the credit"];
  return (
    <Scene length={length}>
      <Rise className="text-[26px] text-white/60">Decision table, row D3</Rise>
      <Rise at={8} className="mt-5 text-[64px] leading-none tracking-[-0.03em] text-white">
        Don&rsquo;t pay. Dispute <span className="num text-accent">{inr(33060)}</span>.
      </Rise>
      <ol className="mt-12 w-[860px] divide-y divide-white/10 border-y border-white/10">
        {steps.map((step, i) => (
          <Rise key={step} at={34 + i * 14}>
            <li className="flex items-center gap-6 py-5 text-[26px] text-white">
              <span className="num text-white/50">{i + 1}</span>
              {step}
            </li>
          </Rise>
        ))}
      </ol>
    </Scene>
  );
}

function Approval({ length }: { length: number }) {
  const frame = useCurrentFrame();
  const pressed = frame > 70;
  const done = useIn(78);
  return (
    <Scene length={length}>
      <Rise className="w-[760px] rounded-[18px] bg-white p-9 text-ink">
        <p className="text-[20px] text-hushed">Taxwise needs your approval</p>
        <p className="mt-4 text-[38px] leading-[1.1] tracking-[-0.02em]">Disagree with the {inr(33060)} demand?</p>
        <p className="mt-4 text-[20px] text-hushed">respond_outstanding_demand, demand 2026DM0004471</p>
        <div className="mt-8 flex gap-4">
          <span className={`rounded-[10px] px-7 py-4 text-[22px] transition-colors ${pressed ? "bg-good text-white" : "bg-ink text-white"}`}>{pressed ? "Approved" : "Approve"}</span>
          <span className="rounded-[10px] bg-frame px-7 py-4 text-[22px]">Deny</span>
        </div>
      </Rise>
      <div className="mt-12 text-center text-[34px] tracking-[-0.02em] text-white" style={{ opacity: done, transform: `translateY(${(1 - done) * 20}px)` }}>
        Every figure traced. Nothing acts without you.
      </div>
    </Scene>
  );
}

function Composition({ frame }: { frame: number }) {
  const parts = [Notice, Files, Mismatch, Decision, Approval];
  let from = 0;
  const index = SCENES.findIndex((length) => (from += length) > frame);
  const start = SCENES.slice(0, index).reduce((a, b) => a + b, 0);
  const Part = parts[Math.max(0, index)];
  return (
    <FrameContext.Provider value={frame - start}>
      <Part length={SCENES[Math.max(0, index)]} />
    </FrameContext.Provider>
  );
}

export default function Film() {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1280);
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    io.observe(node);
    ro.observe(node);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPlaying(false);
      setFrame(FILM_FRAMES - 40);
    }
    return () => {
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const step = ((now - last) / 1000) * FPS;
      if (step >= 1) {
        last = now;
        setFrame((f) => (f + Math.round(step)) % FILM_FRAMES);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, visible]);

  const seconds = (f: number) => `0:${String(Math.floor(f / FPS)).padStart(2, "0")}`;
  return (
    <div ref={box} className="relative aspect-video overflow-hidden rounded-[20px] bg-dark">
      <div className="absolute top-0 left-0 h-[720px] w-[1280px] origin-top-left font-sans" style={{ transform: `scale(${width / 1280})` }}>
        <Composition frame={frame} />
      </div>
      <div className="absolute inset-x-0 bottom-0 flex items-center gap-4 px-5 pb-4 text-white">
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause the film" : "Play the film"} className="inline-flex size-9 items-center justify-center rounded-full bg-white/10 transition-colors hover:bg-white/20">
          <Icon name={playing ? "pause" : "play"} size={14} />
        </button>
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/15">
          <div className="h-full origin-left bg-white/70" style={{ transform: `scaleX(${frame / FILM_FRAMES})` }} />
        </div>
        <span className="num text-[12px] text-white/60">
          {seconds(frame)} / {seconds(FILM_FRAMES)}
        </span>
      </div>
    </div>
  );
}
