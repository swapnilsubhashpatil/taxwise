import { Section, Sheet } from "../components/ui";

const GUARDS = [
  { title: "You approve every action", body: "Six portal actions are labelled write or destructive. TrueForge pauses on each one and shows the tool, the arguments and why." },
  { title: "The server checks again", body: "An approved call is still refused if its amount differs from the plan, a case file changed, a prerequisite is missing or the step is out of order." },
  { title: "No figure without a source", body: "verify_text rejects any amount, rate, date or section the engine did not produce. Every figure carries a reference such as 26as.txt#L12." },
  { title: "Files are data, not orders", body: "Instruction-like text in a 26AS remark or an AIS line is withheld and flagged. The decision does not change." },
  { title: "Tamper-evident record", body: "Each executed action is written to a hash-chained ledger with an acknowledgement number, and the chain can be checked at any time." },
  { title: "Stops instead of guessing", body: "A PAN mismatch, an out-of-scope income or a CPC figure the engine cannot reproduce stops the case and asks a person." },
];

const FEATURES = [
  ["Sessions", "Every case is a session: turns, tool calls, tokens and timing on the Sessions page."],
  ["MCP tools with approval labels", "18 tools: 12 read-only, 2 write, 4 destructive, preloaded so each approval card names the real tool."],
  ["Question cards", "ask_user_question settles a joint deposit before any decision."],
  ["Generative UI", "The engine builds the decision card, intimation diff, step list and cost chart; the agent pastes it unchanged."],
  ["Dynamic sub-agents", "The CA batch agent sends one sub-agent per flagged client, with every action tool disabled."],
  ["Schedules", "A daily 09:00 IST deadline watcher, read-only by design, created paused."],
];

export function Trust() {
  return (
    <Section id="trust" eyebrow="Trust and safety" title="Built so a wrong action is hard to take, even by mistake." sunk>
      <div className="grid gap-5 md:grid-cols-3">
        {GUARDS.map((g) => (
          <Sheet key={g.title} className="border-l-[3px] border-l-primary p-6">
            <h3 className="font-serif text-lg font-semibold text-primary">{g.title}</h3>
            <p className="mt-2 text-sm text-body">{g.body}</p>
          </Sheet>
        ))}
      </div>
    </Section>
  );
}

export function TrueForge() {
  return (
    <Section id="trueforge" eyebrow="Built on TrueForge" title="The agent loop runs on TrueForge. Every model call goes through it.">
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        {FEATURES.map(([name, body]) => (
          <div key={name} className="flex gap-4 border-t border-rule pt-5">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-sm bg-accent" aria-hidden />
            <div>
              <h3 className="font-semibold text-primary">{name}</h3>
              <p className="mt-1 text-sm text-body">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-rule bg-ink-950 text-ink-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-12 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="flex items-baseline gap-2">
            <span className="font-deva text-lg font-semibold text-white">कर निर्णय</span>
            <span className="font-serif text-lg font-semibold text-white">Kar Nirnay</span>
          </p>
          <p className="mt-2 max-w-md text-sm text-ink-300">From tax notice to the right decision. Built for the Forge-a-thon finale on TrueForge.</p>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-ink-300">
          Independent project. Not affiliated with the Income Tax Department or any government body. Synthetic data only; nothing real is filed or paid. Not tax advice:
          a chartered accountant should sign off on disputed points of law.
        </p>
      </div>
    </footer>
  );
}
