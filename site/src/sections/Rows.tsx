import type { ReactNode } from "react";
import { Button, TextLink } from "../components/Button";
import { Container, Section, Title } from "../components/Layout";
import { ApprovalCard } from "../product/ApprovalCard";
import { Frame } from "../product/Frame";
import { IntimationTable } from "../product/IntimationTable";
import { StepList } from "../product/StepList";
import { TriageTable } from "../product/TriageTable";

const RECEIPT = [
  ["intimation.txt#row:amountPayable", "₹33,060"],
  ["form16-acme.txt#L12", "₹29,250 deducted"],
  ["26as.txt#Q4", "no entry"],
  ["engine#demandIfTdsCredited", "₹0 owed"],
];

const RULES = [
  { title: "The amount must match the plan.", body: "An approved call with a different amount is refused." },
  { title: "Changed files stop the case.", body: "Edit a file after the plan and every action is refused." },
  { title: "Unknown figures go to a CA.", body: "A figure the engine can’t reproduce stops the case." },
];

function Receipt() {
  return (
    <figure>
      <figcaption className="text-sm text-hushed">Source receipt for the ₹33,060 demand</figcaption>
      <dl className="num mt-4 divide-y divide-line border-y border-line text-[13px]">
        {RECEIPT.map(([ref, value]) => (
          <div key={ref} className="flex justify-between gap-4 py-2.5">
            <dt className="truncate text-hushed">{ref}</dt>
            <dd className="text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}

function Rules() {
  return (
    <ul className="space-y-5">
      {RULES.map((rule) => (
        <li key={rule.title}>
          <p className="text-ink">{rule.title}</p>
          <p className="mt-1 text-sm text-hushed">{rule.body}</p>
        </li>
      ))}
    </ul>
  );
}

function Batch() {
  return (
    <div>
      <p className="text-ink">Six sample clients, triaged in 21 s.</p>
      <p className="mt-1 text-sm text-hushed">
        <span className="num text-ink">taxwise-batch</span> splits the list across three parallel sub-agents and sorts it by the next deadline.
      </p>
    </div>
  );
}

const ROWS: { id?: string; claim: string; rest: string; link: [string, string]; foot: ReactNode; media: ReactNode; flip?: boolean }[] = [
  {
    claim: "Each figure cites its row.",
    rest: "File, line and the rule that moved it.",
    link: ["/docs/how-it-works", "How figures are traced"],
    foot: <Receipt />,
    media: (
      <Frame title="replay_intimation: employer-default" className="w-[880px] rounded-r-none rounded-b-none">
        <IntimationTable />
      </Frame>
    ),
  },
  {
    id: "approvals",
    claim: "Nothing runs without you.",
    rest: "Each action waits on an approval card.",
    link: ["/docs/approvals", "Approvals and safety"],
    foot: <Rules />,
    flip: true,
    media: (
      <div className="w-[560px] max-w-full space-y-4">
        <ApprovalCard />
        <Frame title="Plan, three steps">
          <StepList />
        </Frame>
      </div>
    ),
  },
  {
    claim: "Built for a CA desk too.",
    rest: "Triage a client list by deadline.",
    link: ["/docs/ca-desk", "For CA desks"],
    foot: <Batch />,
    media: (
      <Frame title="taxwise-batch, 6 cases" className="w-[640px] rounded-r-none rounded-b-none">
        <TriageTable />
      </Frame>
    ),
  },
];

export function Rows() {
  return (
    <Section id="reasons" labelledBy="reasons-title">
      <Container>
        <div className="text-center">
          <Title id="reasons-title" claim="Every rupee has a reason." rest="A fixed engine does the maths." stack className="mx-auto max-w-[960px]" />
          <div className="mt-8 lg:mt-10">
            <Button to="/docs/tax-rules">See the tax rules</Button>
          </div>
        </div>
        <div className="mt-20 space-y-20 md:mt-24 md:space-y-24 lg:mt-32 lg:space-y-32">
          {ROWS.map((row) => (
            <article key={row.claim} id={row.id} aria-label={row.claim} className={`grid grid-cols-1 gap-10 lg:gap-6 ${row.flip ? "lg:grid-cols-[1fr_533px]" : "lg:grid-cols-[533px_1fr]"}`}>
              <div className={`flex flex-col justify-between gap-10 ${row.flip ? "lg:order-2 lg:pl-6" : "lg:pr-6"}`}>
                <div>
                  <Title size="s" claim={row.claim} rest={row.rest} />
                  <div className="mt-4 lg:mt-6">
                    <TextLink to={row.link[0]}>{row.link[1]}</TextLink>
                  </div>
                </div>
                <div className="max-w-[460px]">{row.foot}</div>
              </div>
              <div className={`relative h-[420px] overflow-hidden rounded-xl bg-frame md:h-[560px] lg:h-[680px] ${row.flip ? "lg:order-1" : ""}`}>
                <div aria-hidden className="dots absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_center,#000_10%,transparent_70%)]" />
                <div className={`absolute top-8 left-6 md:top-14 md:left-14 ${row.flip ? "right-6 flex justify-center md:right-14" : ""}`}>{row.media}</div>
              </div>
            </article>
          ))}
        </div>
      </Container>
    </Section>
  );
}
