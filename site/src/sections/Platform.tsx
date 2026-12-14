import type { ReactNode } from "react";
import { Anchor, Button } from "../components/Button";
import { Container, Section, Title } from "../components/Layout";
import { inr } from "../data";
import { Icon } from "../icons";
import { ApprovalCard } from "../product/ApprovalCard";
import { CaseFiles } from "../product/CaseFiles";
import { SAMPLE_CASES } from "../product/cases";
import { Frame } from "../product/Frame";
import { QuarterTable } from "../product/QuarterTable";
import { TriageTable } from "../product/TriageTable";

const VERDICTS = [
  { id: "employer-default", word: "Dispute" },
  { id: "job-switch", word: "Pay" },
  { id: "fd-interest-missed", word: "Revise" },
  { id: "joint-fd", word: "Ask first" },
].map(({ id, word }) => ({ word, c: SAMPLE_CASES.find((c) => c.id === id)! }));

function Verdicts() {
  return (
    <ul className="space-y-2">
      {VERDICTS.map(({ word, c }) => (
        <li key={c.id} className="flex items-center justify-between gap-4 rounded-lg border border-line bg-white px-4 py-3 text-sm">
          <span className="min-w-0">
            <span className="block text-ink">{word}</span>
            <span className="num block truncate text-xs text-hushed">{c.id}</span>
          </span>
          <span className="num text-ink">{c.amount === null ? "who funded it?" : inr(c.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

const CARDS: { to: string; claim: string; rest: string; wide?: boolean; media: ReactNode; mediaClass: string }[] = [
  {
    to: "/docs/reading-your-notice",
    claim: "Reads",
    rest: "every document the department sent you",
    wide: true,
    mediaClass: "left-8 top-32 w-[640px]",
    media: (
      <Frame title="load_case" className="rounded-r-none">
        <CaseFiles />
      </Frame>
    ),
  },
  {
    to: "/docs/how-it-works",
    claim: "Explains",
    rest: "each difference with its file and row",
    wide: true,
    mediaClass: "left-8 top-32 w-[640px]",
    media: (
      <Frame title="reconcile_tds" className="rounded-r-none">
        <QuarterTable />
      </Frame>
    ),
  },
  {
    to: "/docs/remedies",
    claim: "Decides",
    rest: "pay, dispute, rectify or revise",
    mediaClass: "inset-x-8 top-36",
    media: <Verdicts />,
  },
  {
    to: "/docs/approvals",
    claim: "Acts",
    rest: "only after you approve each step",
    mediaClass: "inset-x-8 top-36",
    media: <ApprovalCard />,
  },
  {
    to: "/docs/ca-desk",
    claim: "CA desk",
    rest: "triages a whole client list",
    mediaClass: "left-8 top-36 w-[600px]",
    media: (
      <Frame title="taxwise-batch" className="rounded-r-none">
        <TriageTable />
      </Frame>
    ),
  },
];

function Card({ card }: { card: (typeof CARDS)[number] }) {
  return (
    <Anchor
      to={card.to}
      className={`group relative block h-[440px] overflow-hidden rounded-xl border border-line bg-frame md:col-span-1 ${card.wide ? "lg:col-span-6 lg:h-[483px]" : "lg:col-span-4 lg:h-[525px]"}`}
    >
      <div className="flex items-start justify-between gap-6 pt-8 pr-6 pb-8 pl-8">
        <h3 className="headline-xs max-w-[320px] text-ink">
          {card.claim} <span className="text-hushed">{card.rest}</span>
        </h3>
        <span className="inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-white text-ink">
          <Icon name="arrowOut" size={14} className="arrow-out" />
        </span>
      </div>
      <div aria-hidden className={`absolute origin-top-left transition-transform duration-300 ease-standard lg:group-hover:scale-[1.02] ${card.mediaClass}`}>
        {card.media}
      </div>
    </Anchor>
  );
}

export function Platform() {
  return (
    <Section id="platform" labelledBy="platform-title">
      <Container>
        <Title id="platform-title" size="m" claim="One agent for the whole notice." rest="It reads, explains and decides. You approve." stack />
        <div className="mt-8 flex flex-wrap gap-3 lg:mt-10">
          <Button to="/#story">Follow one case</Button>
          <Button to="/docs/how-it-works" kind="secondary">
            See the architecture
          </Button>
        </div>
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:mt-16 lg:grid-cols-12">
          {CARDS.map((card) => (
            <Card key={card.to} card={card} />
          ))}
        </div>
      </Container>
    </Section>
  );
}
