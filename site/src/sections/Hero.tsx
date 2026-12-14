import { TextLink } from "../components/Button";
import { CommandBar } from "../components/CommandBar";
import { Container } from "../components/Layout";
import { bench } from "../data";
import { HeroStage } from "./HeroStage";
import { Ticker } from "./Ticker";

const fmt = (n: number) => n.toLocaleString("en-IN");

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative pt-[62px]">
      <div aria-hidden className="dots absolute inset-x-0 top-0 h-[1100px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,#000_40%,transparent_100%)]" />
      <Container className="relative pt-12 md:pt-16 lg:pt-[84px]">
        <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-hushed">
          Engine checks matching an independent oracle:
          <span className="num rounded bg-frame px-1.5 py-1 text-[11px] leading-none tracking-normal normal-case text-ink">
            {fmt(bench.oracle.agreed)} / {fmt(bench.oracle.checks)}
          </span>
        </p>
        <h1 id="hero-title" className="headline-xl mt-8 text-ink">
          Tax notice? Know what to do.
        </h1>
        <p className="body-xl mt-6 max-w-[880px] text-hushed">Reads your notice and documents, explains every difference, and says pay, dispute or fix.</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
          <CommandBar command="npm start" cta="Follow one case" to="/#story" />
          <TextLink to="/docs">Read the docs</TextLink>
        </div>
        <HeroStage />
      </Container>
      <Ticker />
    </section>
  );
}
