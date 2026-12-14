import { Anchor, TextLink } from "../components/Button";
import { Container, Section, Title } from "../components/Layout";
import { bench } from "../data";
import { Icon } from "../icons";

const DOCS = [
  { name: "Intimation u/s 143(1)", file: "intimation.txt", figure: "₹33,060 payable" },
  { name: "Filed return, ITR-1", file: "itr.json", figure: "₹1,17,000 TDS claimed" },
  { name: "Form 16", file: "form16-acme.txt", figure: "₹1,17,000 deducted" },
  { name: "Form 26AS", file: "26as.txt", figure: "₹87,750 credited" },
  { name: "AIS", file: "ais.csv", figure: "₹25,000 interest" },
  { name: "CBDT nudge", file: "nudge.txt", figure: "SMS or email" },
];

function Sheet() {
  return (
    <svg aria-hidden width="34" height="42" viewBox="0 0 34 42" className="text-ink/40 transition-colors duration-300 group-hover:text-ink">
      <path d="M1.5 1.5h22l9 9v30h-31z" fill="#fff" stroke="currentColor" strokeWidth="1.2" />
      <path d="M23.5 1.5v9h9" fill="none" stroke="currentColor" strokeWidth="1.2" />
      {[17, 22, 27, 32].map((y, i) => (
        <path key={y} d={`M7 ${y}h${i === 3 ? 10 : 20}`} stroke="currentColor" strokeWidth="1.2" />
      ))}
    </svg>
  );
}

function Plus() {
  return (
    <svg aria-hidden width="9" height="9" viewBox="0 0 9 9" className="absolute -right-[5px] -bottom-[5px] z-10 text-ink/25">
      <path d="M4.5 0v9M0 4.5h9" stroke="currentColor" />
    </svg>
  );
}

export function Documents() {
  return (
    <Section labelledBy="documents-title">
      <Container>
        <Title id="documents-title" size="s" claim="Reads what you already have." rest="Your notice, your return and the three statements behind them." className="max-w-[656px]" />
        <div className="mt-6 lg:mt-8">
          <TextLink to="/docs/reading-your-notice">What each file holds</TextLink>
        </div>
        <div className="mt-10 grid grid-cols-2 overflow-hidden rounded-xl border border-line md:grid-cols-3 lg:mt-12 lg:grid-cols-5 lg:grid-rows-[220px_220px]">
          <ul className="contents">
            {DOCS.map((doc) => (
              <li key={doc.file} className="group relative flex min-h-[164px] flex-col items-center justify-center gap-3 border-r border-b border-line px-4 text-center max-md:even:border-r-0 md:nth-[3n]:border-r-0 lg:nth-[n+4]:border-b-0">
                <Sheet />
                <span className="text-sm text-hushed transition-colors duration-300 group-hover:text-ink">{doc.name}</span>
                <span className="num text-[11px] text-hushed">{doc.figure}</span>
                <Plus />
              </li>
            ))}
          </ul>
          <Anchor
            to="/docs/benchmarks"
            className="group relative col-span-2 flex min-h-[320px] flex-col justify-end bg-dark p-6 text-white md:col-span-3 lg:col-span-2 lg:col-start-4 lg:row-span-2 lg:row-start-1 lg:p-8"
          >
            <div aria-hidden className="dots absolute inset-0 opacity-30 invert [mask-image:linear-gradient(to_top,transparent,#000)]" />
            <span className="absolute top-4 right-4 inline-flex size-7 items-center justify-center rounded-full bg-white/10 text-white/60 transition-colors duration-300 group-hover:bg-white/20 group-hover:text-white">
              <Icon name="arrowOut" size={12} className="arrow-out" />
            </span>
            <span className="relative text-sm text-white/60">Benchmark, {bench.total} cases</span>
            <span className="headline-xl relative mt-6 block">
              {bench.total}/{bench.total}
            </span>
            <span className="relative mt-4 block max-w-[320px] text-white/60">
              Fully correct with Taxwise. The same model alone got {bench.llmOnlyCorrect}/{bench.total}.
            </span>
          </Anchor>
        </div>
      </Container>
    </Section>
  );
}
