import { Container, Section, Title } from "../components/Layout";
import { Icon } from "../icons";

const QUESTIONS = [
  ["Is this tax advice?", "No. It is an independent project, not affiliated with the Income Tax Department, and every case is synthetic. A chartered accountant should sign off on disputed points of law."],
  ["Does it file or pay anything real?", "No. Every action runs on a mock portal and is written to a local ledger, and only after you approve that step in TrueForge."],
  ["Which notices does it read?", "Section 143(1) intimations, outstanding demands and CBDT nudges, read against your filed return, Form 26AS, AIS and Form 16."],
  ["What if the model gets a number wrong?", "It cannot introduce one. The engine computes every figure, any figure the engine did not produce is rejected, and the server refuses an action whose amount differs from the plan."],
  ["Who is it for?", "A resident individual below 60 filing ITR-1, with up to two employers and income up to ₹50 lakh. Anything else stops with “needs a CA”."],
  ["What happens if I deny an action?", "The agent does not retry it. It explains, asks how you want to proceed, or stops."],
];

export function Faq() {
  return (
    <Section id="faq" labelledBy="faq-title">
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[533px_1fr] lg:gap-6">
        <Title id="faq-title" size="s" claim="Questions, answered." rest="Short and specific." />
        <div className="divide-y divide-line border-y border-line">
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className="group">
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-8 py-[18px] text-ink [&::-webkit-details-marker]:hidden">
                {question}
                <Icon name="chevron" className="shrink-0 transition-transform duration-300 group-open:rotate-180" />
              </summary>
              <p className="max-w-[640px] pb-6 text-hushed">{answer}</p>
            </details>
          ))}
        </div>
      </Container>
    </Section>
  );
}
