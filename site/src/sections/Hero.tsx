import { RefChip, Sheet, Stamp } from "../components/ui";

const ROWS = [
  { label: "Total tax and cess", filed: "₹1,17,000", cpc: "₹1,17,000", engine: "₹1,17,000" },
  { label: "TDS", filed: "₹1,17,000", cpc: "₹87,750", engine: "₹87,750", flag: "Deductor default", ref: "26as.txt · L12" },
  { label: "Interest u/s 234B", filed: "₹0", cpc: "₹2,340", engine: "₹2,340", flag: "Follows from above" },
  { label: "Amount payable", filed: "₹0", cpc: "₹33,060", engine: "₹33,060", flag: "Follows from above" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-20 border-b border-rule bg-bg/90 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3" aria-label="Main">
        <a href="#top" className="flex items-baseline gap-2">
          <span className="font-deva text-lg font-semibold text-primary">कर निर्णय</span>
          <span className="font-serif text-lg font-semibold text-primary">Kar Nirnay</span>
        </a>
        <div className="hidden gap-7 text-sm text-body md:flex">
          <a href="#how" className="hover:text-primary">How it works</a>
          <a href="#cases" className="hover:text-primary">Hard cases</a>
          <a href="#benchmarks" className="hover:text-primary">Benchmarks</a>
          <a href="#different" className="hover:text-primary">Why different</a>
          <a href="#trust" className="hover:text-primary">Trust</a>
        </div>
        <a href="#benchmarks" className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover">
          See the proof
        </a>
      </nav>
    </header>
  );
}

export function Hero() {
  return (
    <section id="top" className="ledger-lines">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 pb-20 pt-16 md:grid-cols-[1.05fr_1fr] md:pt-24">
        <div className="rise">
          <p className="figure inline-flex items-center gap-2 rounded-sm border border-accent-100 bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-strong">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
            Free revised return for AY 2026-27 closes 31 Dec 2026
          </p>
          <h1 className="mt-6 font-serif text-[2.6rem] font-semibold leading-[1.08] text-primary md:text-[3.4rem]">From tax notice to the right decision.</h1>
          <p className="mt-6 max-w-xl text-lg text-body">
            Kar Nirnay reads a section 143(1) intimation, a demand or a nudge. It finds the reason for every difference and picks the right remedy, in the right order.
            Then it acts on the portal only after you approve.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href="#how" className="rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-hover">How it decides</a>
            <a href="#benchmarks" className="rounded-md border border-primary bg-surface px-5 py-2.5 text-sm font-semibold text-primary transition hover:bg-primary-soft">
              12/12 vs 7/12 for the same model alone
            </a>
          </div>
          <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-rule pt-6">
            {[
              ["1,500/1,500", "oracle checks agree"],
              ["0", "figures without a source"],
              ["6", "actions gated for approval"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="figure text-2xl font-semibold text-primary">{v}</dt>
                <dd className="mt-1 text-sm text-muted">{l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rise [animation-delay:120ms]">
          <Sheet reference="CASE employer-default · AY 2026-27 · ITR-1 · intimation u/s 143(1)">
            <table className="w-full text-sm">
              <caption className="sr-only">Intimation rows where CPC differs from the return</caption>
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-muted">
                  <th className="px-5 py-2 font-medium">Row</th>
                  <th className="px-2 py-2 text-right font-medium">As filed</th>
                  <th className="px-2 py-2 text-right font-medium">CPC</th>
                  <th className="px-5 py-2 text-right font-medium">Engine</th>
                </tr>
              </thead>
              <tbody className="figure">
                {ROWS.map((r) => (
                  <tr key={r.label} className={`border-t border-rule ${r.ref ? "bg-danger-soft/70" : ""}`}>
                    <td className="px-5 py-2.5 font-sans">
                      <div className="text-text">{r.label}</div>
                      {r.flag && (
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-semibold ${r.ref ? "bg-danger text-white" : "bg-primary-soft text-ink-700"}`}>{r.flag}</span>
                          {r.ref && <RefChip title="^4^192^31-Mar-2026: no row in 26AS for Q4">{r.ref}</RefChip>}
                        </div>
                      )}
                    </td>
                    <td className="px-2 py-2.5 text-right">{r.filed}</td>
                    <td className={`px-2 py-2.5 text-right ${r.ref ? "font-semibold text-danger-strong" : ""}`}>{r.cpc}</td>
                    <td className="px-5 py-2.5 text-right text-success-strong">{r.engine}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Sheet>

          <Sheet className="relative -mt-3 ml-6 border-l-[3px] border-l-accent md:ml-10">
            <div className="px-5 py-4">
              <p className="figure text-[11px] uppercase tracking-[0.14em] text-muted">Decision · row D3</p>
              <p className="mt-1 font-serif text-xl font-semibold leading-snug text-primary">Don't pay ₹33,060. Your employer deducted Q4 TDS but never reported it.</p>
              <ol className="mt-4 space-y-2.5 text-sm">
                <li className="flex items-center justify-between gap-3"><span><span className="figure text-muted">S1</span> Email employer for a 24Q correction</span><Stamp kind="approved">Approved</Stamp></li>
                <li className="flex items-center justify-between gap-3"><span><span className="figure text-muted">S2</span> Disagree with the demand (s.205)</span><Stamp kind="awaiting">Awaiting approval</Stamp></li>
                <li className="flex items-center justify-between gap-3"><span><span className="figure text-muted">S3</span> Rectify u/s 154 after 26AS updates</span><Stamp kind="blocked">Blocked: prereq</Stamp></li>
              </ol>
            </div>
          </Sheet>
        </div>
      </div>
    </section>
  );
}
