import { CommandBar } from "../components/CommandBar";
import { Container, Section } from "../components/Layout";

export function Try() {
  return (
    <Section id="try" labelledBy="try-title">
      <Container className="flex flex-col items-center text-center">
        <h2 id="try-title" className="headline-xs text-ink">
          Tax notice? Know what to do.
        </h2>
        <CommandBar command="npm install && npm start" cta="Setup guide" to="/docs/getting-started" className="mt-8 sm:max-w-[560px] lg:mt-10" />
        <p className="mt-6 max-w-[560px] text-sm text-hushed">
          First copy <span className="num text-ink">.env.example</span> to <span className="num text-ink">.env</span> and add your Anthropic API key. TrueForge opens on{" "}
          <span className="num text-ink">localhost:8790</span>, the Taxwise console on <span className="num text-ink">localhost:8780</span>.
        </p>
      </Container>
    </Section>
  );
}
