import { Fragment } from "react";
import { inr, Section, Sheet } from "../components/ui";
import { bench } from "../data";

function Tile({ value, label, note, tone = "ink" }: { value: string; label: string; note: string; tone?: "ink" | "good" | "bad" }) {
  const color = tone === "good" ? "text-success-strong" : tone === "bad" ? "text-danger-strong" : "text-primary";
  return (
    <Sheet className="p-6">
      <p className={`figure text-[2.4rem] font-semibold leading-none ${color}`}>{value}</p>
      <p className="mt-3 font-medium text-text">{label}</p>
      <p className="mt-1 text-sm text-muted">{note}</p>
    </Sheet>
  );
}

export function Benchmarks() {
  return (
    <Section
      id="benchmarks"
      eyebrow="Benchmarks"
      title="Same model. With the desk: every case right. Alone: wrong on the hard ones."
      intro={`We gave ${bench.model} every case file and asked for the verdict, the amount to pay and the amount to dispute, with no tools. Then we ran the same cases through Kar Nirnay. Answers were checked by hand.`}
      sunk
    >
      <div className="grid gap-5 md:grid-cols-4">
        <Tile value={`${bench.total}/${bench.total}`} label="Kar Nirnay fully correct" note="engine answers; live agent checked on 4 of them" tone="good" />
        <Tile value={`${bench.llmOnlyCorrect}/${bench.total}`} label="Same model alone" note={`${bench.sampleLlm}/${bench.sampleTotal} easy, ${bench.hardLlm}/${bench.hardTotal} hard`} tone="bad" />
        <Tile value={bench.oracle.agreement} label="Engine vs independent oracle" note={`${bench.oracle.cases} random cases, seed ${bench.oracle.seed}`} />
        <Tile value="24 s" label="One live case, end to end" note="Sonnet via TrueForge, 2 approvals, card rendered" />
      </div>

      <Sheet className="mt-8 overflow-x-auto" reference="Case-by-case · correct answer vs the model alone">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
              <th className="px-5 py-2.5 font-medium">Case</th>
              <th className="px-3 py-2.5 font-medium">Correct answer</th>
              <th className="px-3 py-2.5 font-medium">Model alone</th>
              <th className="px-5 py-2.5 text-right font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            {bench.rows.map((r) => {
              const ok = bench.allOk(r);
              return (
                <Fragment key={r.caseId}>
                  <tr className={`border-t border-rule ${ok ? "" : "bg-danger-soft/50"}`}>
                    <td className="figure px-5 py-2.5 text-[13px]">{r.caseId}</td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium">{r.expected.verdict.replace(/_/g, " ").toLowerCase()}</span>
                      <span className="figure ml-2 text-muted">pay {inr(r.expected.pay)} · dispute {inr(r.expected.disputed)}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium">{r.llmOnly.verdict.replace(/_/g, " ").toLowerCase()}</span>
                      <span className="figure ml-2 text-muted">pay {inr(r.llmOnly.pay ?? 0)} · dispute {inr(r.llmOnly.disputed ?? 0)}</span>
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <span className={`rounded-sm px-2 py-0.5 text-xs font-semibold ${ok ? "bg-success-soft text-success-strong" : "bg-danger text-white"}`}>{ok ? "Correct" : "Wrong"}</span>
                    </td>
                  </tr>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </Sheet>

      <div className="mt-8 grid gap-5 md:grid-cols-[1.2fr_1fr]">
        <Sheet className="p-6" reference="Cost of waiting · ₹40,000 FD interest left out">
          {[
            ["By 31 Dec 2026", "Revised return, no fee", 47450],
            ["10 Feb 2027", "Revised + s.234-I fee", 53290],
            ["1 Jun 2027", "ITR-U + 25% u/s 140B", 62440],
          ].map(([when, route, cost]) => (
            <div key={String(when)} className="mt-3 first:mt-0">
              <div className="flex justify-between text-sm">
                <span>
                  <span className="font-medium">{when}</span> <span className="text-muted">· {route}</span>
                </span>
                <span className="figure font-semibold text-primary">{inr(Number(cost))}</span>
              </div>
              <div className="mt-1.5 h-2.5 rounded-sm bg-sunk">
                <div className={`h-2.5 rounded-sm ${cost === 47450 ? "bg-primary" : "bg-rule-strong"}`} style={{ width: `${(Number(cost) / 62440) * 100}%` }} />
              </div>
            </div>
          ))}
        </Sheet>
        <Sheet className="p-6" reference="Where the model alone went wrong">
          <ul className="space-y-3 text-sm text-body">
            <li>Dropped interest, the s.234-I fee and the s.140B charge when the return had to be corrected.</li>
            <li>Split a part-correct demand wrongly: ₹20,430 to pay instead of ₹16,900.</li>
            <li>Invented a ₹5,000 dispute over a CPC figure that cannot be reproduced, instead of stopping.</li>
          </ul>
        </Sheet>
      </div>
    </Section>
  );
}

type Mark = "yes" | "partial" | "no";
const COMPARE: { capability: string; marks: Mark[] }[] = [
  { capability: "Reads the 143(1) intimation itself", marks: ["yes", "no", "partial", "no", "no"] },
  { capability: "Reason for every row CPC changed", marks: ["yes", "partial", "partial", "no", "no"] },
  { capability: "Chooses remedy and order (pay, dispute, rectify, revise, ITR-U)", marks: ["yes", "partial", "partial", "partial", "no"] },
  { capability: "Every figure traced to file and row", marks: ["yes", "no", "no", "no", "no"] },
  { capability: "Actions gated by approval and server checks", marks: ["yes", "no", "no", "no", "no"] },
  { capability: "Cost of waiting (fee and ITR-U tiers)", marks: ["yes", "no", "no", "no", "no"] },
  { capability: "Batch triage for a CA desk", marks: ["yes", "partial", "yes", "no", "no"] },
];
const COLS = ["Kar Nirnay", "Human notice service (₹750-25,399)", "AI notice drafters for CAs", "Free 143(1)(a) helper", "Government chatbot"];
const MARK = { yes: ["✓", "Yes", "text-success-strong"], partial: ["◐", "Partly", "text-accent-strong"], no: ["✗", "No", "text-muted"] } as const;

export function Comparison() {
  return (
    <Section
      id="different"
      eyebrow="Why it is different"
      title="Filing apps and reply drafters exist. Turning an intimation into the right action does not."
      intro="Based on public product pages reviewed in Dec 2026. Partly means a human does it, or the user has to enter the figures by hand."
    >
      <Sheet className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
              <th className="px-5 py-3 font-medium">Capability</th>
              {COLS.map((c, i) => (
                <th key={c} className={`px-3 py-3 text-center font-medium ${i === 0 ? "bg-primary-soft text-primary" : ""}`}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.map((row) => (
              <tr key={row.capability} className="border-t border-rule">
                <td className="px-5 py-3 text-text">{row.capability}</td>
                {row.marks.map((m, i) => {
                  const [symbol, label, color] = MARK[m];
                  return (
                    <td key={i} className={`px-3 py-3 text-center ${i === 0 ? "bg-primary-soft" : ""}`}>
                      <span className={`font-semibold ${color}`} aria-label={label} title={label}>{symbol}</span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Sheet>
    </Section>
  );
}
