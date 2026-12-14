import type { ReactNode } from "react";
import { CropMarks, MicroLabel } from "../product/Marks";

function Row({ left, right, tone = "text-ink" }: { left: string; right: string; tone?: string }) {
  return (
    <p className="flex justify-between gap-4 border-t border-line py-1.5 text-xs text-hushed first:border-t-0">
      {left}
      <span className={`num ${tone}`}>{right}</span>
    </p>
  );
}

function Paper({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="relative rounded-lg border border-line bg-white p-4">
      <CropMarks />
      <MicroLabel>{title}</MicroLabel>
      <div className="mt-3">{children}</div>
    </div>
  );
}

export type Piece = { id: string; at: string; drift: [number, number]; node: ReactNode };

export const PIECES: Piece[] = [
  {
    id: "intimation",
    at: "left-[3%] top-[6%] w-[270px]",
    drift: [-120, -40],
    node: (
      <Paper title="Intimation u/s 143(1)">
        <Row left="TDS claimed" right="₹1,17,000" />
        <Row left="TDS allowed" right="₹87,750" />
        <Row left="Amount payable" right="₹33,060" tone="text-bad" />
      </Paper>
    ),
  },
  {
    id: "form16",
    at: "left-[27%] top-[44%] w-[250px]",
    drift: [-60, 90],
    node: (
      <Paper title="Form 16, Part A">
        <Row left="Q1 to Q3" right="₹87,750" />
        <Row left="Q4 deducted" right="₹29,250" />
        <Row left="Total deducted" right="₹1,17,000" />
      </Paper>
    ),
  },
  {
    id: "26as",
    at: "right-[24%] top-[2%] w-[260px]",
    drift: [60, -80],
    node: (
      <Paper title="Form 26AS, Part A">
        <Row left="Q1" right="₹29,250" />
        <Row left="Q2" right="₹29,250" />
        <Row left="Q3" right="₹29,250" />
        <p className="mt-1 flex justify-between gap-4 rounded bg-bad-soft px-2 py-1.5 text-xs text-bad">
          Q4 <span className="num">no entry</span>
        </p>
      </Paper>
    ),
  },
  {
    id: "ais",
    at: "right-[3%] top-[48%] w-[240px]",
    drift: [140, 30],
    node: (
      <Paper title="AIS, ais.csv">
        <Row left="Interest from deposit" right="₹25,000" />
      </Paper>
    ),
  },
  {
    id: "itr",
    at: "left-[5%] top-[66%] w-[250px]",
    drift: [-100, 80],
    node: (
      <Paper title="Filed return, itr.json">
        <pre className="num text-xs leading-5 text-hushed">{`"TaxPaid": {\n  "TDS": `}<span className="text-ink">117000</span>{`\n}`}</pre>
      </Paper>
    ),
  },
  {
    id: "inbox",
    at: "left-[29%] top-0",
    drift: [0, -120],
    node: (
      <p className="flex items-center gap-3 rounded-xl border border-line bg-white py-2 pr-4 pl-3 text-sm text-ink">
        <span className="num inline-flex size-6 items-center justify-center rounded-full bg-bad text-[11px] text-white">1</span>
        Demand notice, respond by 25 Dec
      </p>
    ),
  },
  {
    id: "question",
    at: "right-[14%] bottom-[6%]",
    drift: [80, 100],
    node: <p className="rounded-2xl rounded-br-sm bg-frame px-4 py-2.5 text-sm text-ink">Do I just pay ₹33,060?</p>,
  },
];

export function Threads() {
  return (
    <svg aria-hidden className="absolute inset-0 h-full w-full text-ink/25" viewBox="0 0 1000 560" preserveAspectRatio="none" fill="none">
      <g stroke="currentColor" strokeDasharray="3 5" vectorEffect="non-scaling-stroke">
        <path d="M250 90 C 360 60, 420 40, 470 50" vectorEffect="non-scaling-stroke" />
        <path d="M240 150 C 300 240, 300 260, 330 280" vectorEffect="non-scaling-stroke" />
        <path d="M600 60 C 560 60, 540 40, 520 50" vectorEffect="non-scaling-stroke" />
        <path d="M640 160 C 620 240, 520 300, 500 300" vectorEffect="non-scaling-stroke" />
        <path d="M790 200 C 820 240, 840 260, 860 280" vectorEffect="non-scaling-stroke" />
        <path d="M200 380 C 240 420, 260 440, 300 400" vectorEffect="non-scaling-stroke" />
        <path d="M720 500 C 640 460, 560 420, 480 400" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}
