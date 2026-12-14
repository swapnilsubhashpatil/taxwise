import { TextLink } from "../components/Button";
import { Container, Kicker, Title } from "../components/Layout";
import { bench } from "../data";

const fmt = (n: number) => n.toLocaleString("en-IN");

export function Results() {
  const stats = [
    { lead: "Taxwise", value: `${bench.total}/${bench.total}`, caption: `cases fully correct. Same model alone: ${bench.llmOnlyCorrect}/${bench.total}`, note: 1 },
    { lead: "Engine", value: `${fmt(bench.oracle.agreed)}/${fmt(bench.oracle.checks)}`, caption: "checks agree with an independent oracle", note: 2 },
    { lead: "About", value: "25 s", caption: "for one live case, end to end", note: 3 },
  ];
  return (
    <section id="results" aria-labelledby="results-title" data-nav-theme="dark" className="mt-20 bg-dark py-20 md:mt-24 md:py-24 lg:mt-32 lg:py-32">
      <Container>
        <div className="text-center">
          <Kicker dark>Measured on 15 Dec 2026 with synthetic cases</Kicker>
          <Title id="results-title" dark claim={`Right on ${bench.total} of ${bench.total} cases.`} />
        </div>
        <dl className="mt-10 grid gap-6 md:mt-12 md:grid-cols-3 lg:mt-16">
          {stats.map((stat) => (
            <div key={stat.lead} className="flex flex-col rounded-xl border border-white/10 bg-white/[.024] px-6 py-8">
              <dt className="text-white/60">{stat.lead}</dt>
              <dd className="headline-xl mt-[60px] text-white">{stat.value}</dd>
              <dd className="mt-4 text-white">
                {stat.caption}
                <sup className="ml-0.5 text-white/60">{stat.note}</sup>
              </dd>
            </div>
          ))}
        </dl>
        <ol className="mt-10 max-w-[860px] list-decimal space-y-1 pl-4 text-[13px] leading-[19px] text-white/60 lg:mt-12">
          <li>Six sample and six hard cases. A case counts only when the verdict, the amount to pay and the amount to dispute all match. Taxwise answers from its engine; the live agent was checked on four of them.</li>
          <li>New- and old-regime tax with s.87A relief and cess, and s.234B interest, on 500 random cases.</li>
          <li>Live runs took 24 to 34 s per case.</li>
        </ol>
        <div className="mt-6">
          <TextLink to="/docs/benchmarks" dark>
            See the method
          </TextLink>
        </div>
      </Container>
    </section>
  );
}
