import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import type { Overview } from "../../lib/api.ts";
import type { Resource } from "../../state/useResource.ts";
import { CaseCard } from "./CaseCard.tsx";
import { HowItWorks } from "./HowItWorks.tsx";

export function HomePage({ overview }: { overview: Resource<Overview> }) {
  const cases = overview.data?.cases ?? [];
  return (
    <main className="space-y-16 pt-14 pb-24 md:pt-20">
      <header className="max-w-[760px]">
        <h1 className="text-[34px] leading-[38px] md:text-[48px] md:leading-[50px]">Pick a notice to work on.</h1>
        <p className="mt-4 text-lg leading-6 text-hushed">Each case is a taxpayer with a notice. Taxwise reads it, explains it and tells you what to do.</p>
      </header>

      <HowItWorks />

      <section aria-labelledby="cases-title" className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="cases-title" className="text-[28px] leading-8">
            Cases <span className="text-hushed">{cases.length ? `${cases.length} on the desk` : ""}</span>
          </h2>
          <a href="#/triage" className="btn">
            <Icon name="team" />
            Triage all cases (CA desk)
          </a>
        </div>

        {overview.loading && !overview.data && <Message icon="running">Loading the cases and running the engine on each one.</Message>}
        {overview.error && !overview.data && (
          <Message icon="alert" tone="text-bad">
            Could not load the cases: {overview.error}. Run <code className="figure">npm start</code> in the project folder, then{" "}
            <button type="button" className="underline decoration-1 underline-offset-2" onClick={overview.reload}>try again</button>.
          </Message>
        )}
        {overview.data && cases.length === 0 && (
          <Message icon="files">No cases yet. Add one with <code className="figure">npm run make-case</code> and it appears here.</Message>
        )}

        <ul className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {cases.map((c) => <CaseCard key={c.caseId} summary={c} />)}
        </ul>
      </section>
    </main>
  );
}
