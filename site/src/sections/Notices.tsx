import { useState } from "react";
import { Button } from "../components/Button";
import { Container, Section, Title } from "../components/Layout";
import { inr } from "../data";
import { SAMPLE_CASES } from "../product/cases";

export function Notices() {
  const [picked, setPicked] = useState(SAMPLE_CASES[0].id);
  const current = SAMPLE_CASES.find((c) => c.id === picked)!;

  return (
    <Section id="notices" labelledBy="notices-title">
      <Container>
        <div className="relative overflow-hidden rounded-xl bg-frame px-4 py-16 md:px-8 lg:py-24">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_0%,#fff,transparent)]" />
          <div className="relative mx-auto max-w-[800px]">
            <div className="text-center">
              <Title id="notices-title" claim="Pick your situation." />
              <p className="mt-5 text-hushed lg:mt-6">Six sample notices, each with the action Taxwise takes.</p>
            </div>
            <div role="group" aria-label="Sample situations" className="mt-10 grid gap-3 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3">
              {SAMPLE_CASES.map((c) => {
                const selected = c.id === picked;
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPicked(c.id)}
                    className={`min-h-[64px] rounded-md bg-white px-4 py-3 text-left text-sm transition-colors duration-300 ease-standard ${selected ? "text-ink ring-1 ring-ink" : "text-hushed ring-1 ring-transparent hover:text-ink"}`}
                  >
                    {c.situation}
                  </button>
                );
              })}
            </div>
            <div key={current.id} aria-live="polite" className="reveal mt-6 rounded-xl border border-line bg-white p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
                <p className="body-xl text-ink">{current.says}.</p>
                <p className="num text-ink">{current.amount === null ? "No amount yet" : inr(current.amount)}</p>
              </div>
              <p className="mt-3 text-sm text-hushed">{current.detail}</p>
              <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-hushed">
                <span>
                  Case <span className="num text-ink">{current.id}</span>
                </span>
                <span>
                  Next deadline <span className="text-ink">{current.deadline}</span>
                </span>
              </p>
            </div>
            <Button to="/docs/sample-cases" kind="dark" size="lg" className="mt-3 w-full">
              Read all six cases
            </Button>
          </div>
        </div>
      </Container>
    </Section>
  );
}
