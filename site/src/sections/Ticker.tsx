import { useEffect, useRef, useState, type RefObject } from "react";
import { Container } from "../components/Layout";

const FACTS = [
  ["Files read", "5"],
  ["Intimation rows replayed", "5"],
  ["TDS quarters matched", "4"],
  ["Missing Q4 TDS", "₹29,250"],
  ["Demand disputed", "₹33,060"],
  ["To pay now", "₹0"],
  ["Decision row", "D3"],
  ["Steps planned", "3"],
  ["Live run", "24 s"],
];

const BAR = 40;

function useFloating(slot: RefObject<HTMLDivElement | null>) {
  const [floating, setFloating] = useState(false);
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const node = slot.current;
      if (node) setFloating(node.getBoundingClientRect().top + BAR > window.innerHeight);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [slot]);
  return floating;
}

function Facts({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0">
      {FACTS.map(([label, value]) => (
        <li key={label} className="eyebrow flex items-center gap-2 border-l border-line px-4 whitespace-nowrap text-hushed">
          {label}:
          <span className="num rounded bg-frame px-1.5 py-1 text-[11px] leading-none tracking-normal normal-case text-ink">{value}</span>
        </li>
      ))}
    </ul>
  );
}

export function Ticker() {
  const slot = useRef<HTMLDivElement>(null);
  const floating = useFloating(slot);
  return (
    <div ref={slot} className="mt-12 h-10 lg:mt-16">
      <div className={floating ? "fixed inset-x-0 bottom-0 z-[200] border-t border-line bg-white" : ""}>
        <Container className="flex h-10 items-center gap-4">
          <p className="eyebrow flex shrink-0 items-center gap-2 text-ink">
            <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              {[1, 6, 11].flatMap((x) => [1, 6, 11].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={x === 6 && y === 6 ? 0 : 1} />))}
            </svg>
            Case employer-default:
          </p>
          <div className="fade-x min-w-0 flex-1 overflow-hidden">
            <div className="marquee flex w-max [--marquee-duration:45s]">
              <Facts />
              <Facts hidden />
            </div>
          </div>
        </Container>
      </div>
    </div>
  );
}
