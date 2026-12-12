import { Hero, Nav } from "./sections/Hero";
import { Benchmarks, Comparison } from "./sections/Proof";
import { HardCases, HowItWorks, Problem } from "./sections/Story";
import { Footer, Trust, TrueForge } from "./sections/Trust";

export function App() {
  return (
    <>
      <a href="#how" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Nav />
      <main>
        <Hero />
        <Problem />
        <HowItWorks />
        <HardCases />
        <Benchmarks />
        <Comparison />
        <Trust />
        <TrueForge />
      </main>
      <Footer />
    </>
  );
}
