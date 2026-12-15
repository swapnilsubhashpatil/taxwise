import { DecisionCard } from "../product/DecisionCard";
import { A, Code, Figure, H2, List, Note, P, Pre, Steps, Table } from "./blocks";
import { doc } from "./docPage";

const GROUP = "Start here";

export const startPages = [
  doc(
    "",
    GROUP,
    "What is Taxwise",
    "An agent that turns a tax notice into the right action, with your approval.",
    <>
      <P>
        You get a notice from the Income Tax Department: a section 143(1) intimation, a demand, or a CBDT nudge by SMS or email. The notice says what the
        department changed. It never says why, or what you should do. Taxwise answers both questions and then does the work, one approved step at a time.
      </P>
      <Steps
        items={[
          "It reads the case files: your filed return, Form 26AS, AIS, Form 16 and the notice.",
          "It recomputes every row of the notice and gives each difference a reason.",
          "It picks the remedy and the order: pay, dispute, rectify, revise, file an updated return or give AIS feedback.",
          "It drafts each step and acts on a mock portal only after you approve it in TrueForge.",
        ]}
      />
      <Figure caption="The decision card for the employer-default sample case.">
        <DecisionCard />
      </Figure>
      <H2>Two rules it never breaks</H2>
      <List
        items={[
          "The model never computes money. Every figure comes from a deterministic engine and carries the file and row it came from.",
          "Nothing happens without you. Each action pauses for approval, and the server checks it again before it runs.",
        ]}
      />
      <H2>Who it is for</H2>
      <P>A resident individual below 60 filing ITR-1 for AY 2026-27, with up to 2 employers, salary plus interest and dividends, and income up to ₹50 lakh. Anything else stops with “needs a CA”.</P>
      <Note>
        Independent project, not affiliated with the Income Tax Department. Synthetic data only, nothing real is filed or paid. Not tax advice: a chartered
        accountant should sign off on disputed points of law.
      </Note>
      <H2>Where to go next</H2>
      <List
        items={[
          <><A to="/docs/getting-started">Getting started</A>: install it and run a sample case.</>,
          <><A to="/docs/remedies">Remedies</A>: what you can do about a notice, and what each costs.</>,
          <><A to="/docs/decision-table">Decision table</A>: how Taxwise picks the remedy, row by row.</>,
        ]}
      />
    </>,
  ),
  doc(
    "getting-started",
    GROUP,
    "Getting started",
    "Install, add an API key and run your first sample case.",
    <>
      <H2>What you need</H2>
      <List items={["Node.js 22.18 or newer", "One model key: a TrueFoundry AI Gateway key (default model GLM 5.3 Flash) or an Anthropic API key (Claude Haiku 5.5)"]} />
      <H2>Install and start</H2>
      <Pre label="From the repository root">{`npm install
cp .env.example .env
npm start`}</Pre>
      <P>
        Before <Code>npm start</Code>, open <Code>.env</Code> and set <Code>TFY_BASE_URL</Code> and <Code>TFY_API_KEY</Code> (or <Code>ANTHROPIC_API_KEY</Code>) and <Code>TW_MCP_TOKEN</Code> (any long random string).
        Wait until the terminal says Taxwise is ready.
      </P>
      <Steps
        items={[
          <>In a second terminal, run <Code>npm run preflight</Code>. Every line should say PASS.</>,
          <>Open the TrueForge UI at <Code>http://localhost:8790</Code> and start a new chat with the agent <Code>taxwise-desk</Code>.</>,
          <>Ask: <Code>Case employer-default: what should I do about this intimation?</Code></>,
          "Watch the agent steps, then approve or deny each action card.",
        ]}
      />
      <P>
        The Taxwise console runs at <Code>http://localhost:8780</Code>.
      </P>
      <H2>Useful commands</H2>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<Code>npm start</Code>, "Start the MCP server and TrueForge; register tools, agents and the schedule"],
          [<Code>npm run preflight</Code>, "Check the whole stack before a live run"],
          [<Code>npm run analyse -- cases/samples/employer-default 2026-12-15</Code>, "Print the engine’s analysis and plan, with no model cost"],
          [<Code>npm run make-case -- spec.json cases/samples</Code>, "Generate a case folder from a spec"],
        ]}
      />
      <Note>
        Deadlines and interest depend on today’s date. To freeze it, add <Code>TW_AS_OF=2026-12-15</Code> to <Code>.env</Code> and restart.
      </Note>
    </>,
  ),
  doc(
    "reading-your-notice",
    "Tax guide",
    "Reading your notice",
    "What a section 143(1) intimation, a demand and a CBDT nudge mean.",
    <>
      <H2>The intimation</H2>
      <P>
        After you file, the department’s processing centre (CPC) recomputes your return and sends a section 143(1) intimation. It has two columns: what you
        filed, and what CPC computed. Where they differ, you get a demand or a smaller refund.
      </P>
      <Table
        head={["Row", "As filed", "As computed by CPC"]}
        numeric={[1, 2]}
        rows={[
          ["Total tax and cess", "₹1,17,000", "₹1,17,000"],
          ["TDS", "₹1,17,000", "₹87,750"],
          ["Interest u/s 234B", "₹0", "₹2,340"],
          ["Interest u/s 234C", "₹0", "₹1,470"],
          ["Amount payable", "₹0", "₹33,060"],
        ]}
      />
      <P>Here only the TDS row really changed. The interest and the demand follow from it. Taxwise labels each row that way.</P>
      <H2>The demand</H2>
      <P>
        A demand is the amount payable on the intimation. You respond on the portal: agree and pay, or disagree with reasons. Agreeing cannot be undone, so
        Taxwise explains first. The response window is 30 days from the intimation.
      </P>
      <H2>The CBDT nudge</H2>
      <P>
        A nudge is an SMS or email saying AIS shows income your return did not report. It is not a demand. The cheapest fix depends on the date, so Taxwise
        prices each route.
      </P>
      <H2>Source refs</H2>
      <List
        items={[
          <><Code>26as.txt#L12</Code> is line 12 of Form 26AS.</>,
          <><Code>form16-acme.txt#L12</Code> is line 12 of the Form 16.</>,
          <><Code>intimation.txt#row:amountPayable</Code> is a row of the intimation.</>,
          <><Code>itr.json#/ITR/ITR1/...</Code> is a path in the filed return.</>,
        ]}
      />
    </>,
  ),
];
