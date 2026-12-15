import type { ReactNode } from "react";
import { Icon } from "../icons";
import type { RowReason, StepState } from "./caseData";

export function RefChip({ children }: { children: ReactNode }) {
  return <span className="num inline-flex whitespace-nowrap rounded bg-frame px-1.5 py-0.5 text-[11px] leading-4 text-hushed">{children}</span>;
}

const TAG: Record<RowReason, string> = {
  matches: "text-good",
  primary: "bg-accent-soft text-ink",
  follows: "text-hushed",
};

export function ReasonTag({ kind, children }: { kind: RowReason; children: ReactNode }) {
  return <span className={`inline-flex whitespace-nowrap rounded px-1.5 py-0.5 text-xs ${TAG[kind]}`}>{children}</span>;
}

const STATUS: Record<StepState, { label: string; className: string; mark: ReactNode }> = {
  approved: { label: "Approved", className: "text-good", mark: <Icon name="check" size={12} /> },
  awaiting: { label: "Awaiting approval", className: "text-ink", mark: <Icon name="clock" size={12} /> },
  blocked: { label: "Blocked until 26AS updates", className: "text-hushed", mark: <Icon name="lock" size={12} /> },
};

export function Status({ state }: { state: StepState }) {
  const status = STATUS[state];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-xs ${status.className}`}>
      <span className="inline-flex size-3 items-center justify-center">{status.mark}</span>
      {status.label}
    </span>
  );
}

export function CropMarks() {
  return (
    <>
      {["-top-px -left-px", "-top-px -right-px", "-bottom-px -left-px", "-bottom-px -right-px"].map((at) => (
        <span key={at} aria-hidden className={`absolute size-[3px] bg-ink ${at}`} />
      ))}
    </>
  );
}

export function MicroLabel({ children }: { children: ReactNode }) {
  return <p className="eyebrow text-ink">{children}</p>;
}
