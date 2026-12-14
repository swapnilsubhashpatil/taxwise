import { bench, inr, TRUEFORGE_URL } from "../data";
import { A, Code, H2, List, P, Pre, Table } from "./blocks";
import { doc } from "./docPage";

const GROUP = "Reference";

const answer = (verdict: string, pay: number | null, disputed: number | null) => `${verdict}, pay ${pay === null ? "none" : inr(pay)}, disputed ${disputed === null ? "none" : inr(disputed)}`;

const COMPARE: [string, string, string, string, string][] = [
  ["Reads the 143(1) intimation itself", "Yes", "No", "Partly", "No"],
  ["Reason for every row CPC changed", "Yes", "Partly", "Partly", "No"],
  ["Chooses the remedy and the order", "Yes", "Partly", "Partly", "Partly"],
  ["Every figure traced to file and row", "Yes", "No", "No", "No"],
  ["Actions gated by approval and server checks", "Yes", "No", "No", "No"],
  ["Cost of waiting, with fee and ITR-U tiers", "Yes", "No", "No", "No"],
  ["Batch triage for a CA desk", "Yes", "Partly", "Yes", "No"],
];

export const referencePages = [
  doc(
    "how-it-works",
    GROUP,
    "How it works",
    "TrueForge, the MCP server, the engine and the mock portal.",
    <>
      <Pre label="Architecture">{`TrueForge (sessions, approvals, question cards, sub-agents, schedule)
   |  MCP over Streamable HTTP, 127.0.0.1, bearer token
   v
Taxwise MCP server: 18 tools (12 read-only, 2 write, 4 destructive)
   parsers   ITR JSON, 26AS, AIS, Form 16, intimation, nudge
   engine    AY 2026-27 rules as data, reconciliation, replay, decision table
   drafts    step documents and verify_text
   portal    mock e-filing ledger, hash-chained, with server-side guards`}</Pre>
      <P>
        The agent loop runs on <A to={TRUEFORGE_URL}>TrueForge</A>. The model reads tool results, explains them and asks for approval. It never computes a
        figure.
      </P>
      <H2>What happens on every case</H2>
      <Table
        head={["Tool", "What it does"]}
        rows={[
          [<Code>load_case</Code>, "Reads all files; stops on a PAN mismatch or a broken file"],
          [<Code>reconcile_tds</Code>, "Compares TDS per employer and quarter across Form 16, 26AS and the return"],
          [<Code>reconcile_income</Code>, "Compares AIS income with the return; finds duplicates and joint accounts"],
          [<Code>replay_intimation</Code>, "Recomputes every intimation row and gives each difference a reason"],
          [<Code>decide_actions</Code>, "Picks the verdict, ordered steps and deadlines; returns the visual card"],
          [<Code>draft_document</Code>, "Shows the text of each step before it runs"],
          [<Code>verify_text</Code>, "Checks that every ₹, %, date and section in the answer came from the engine"],
        ]}
      />
      <P>
        The other read-only tools are <Code>list_cases</Code>, <Code>get_source_rows</Code>, <Code>batch_triage</Code>, <Code>get_playbook</Code> and{" "}
        <Code>audit_log</Code>. The six action tools are listed in <A to="/docs/approvals">Approvals and safety</A>.
      </P>
      <H2>Agents</H2>
      <List
        items={[
          <><Code>taxwise-desk</Code> acts with approval.</>,
          <><Code>taxwise-batch</Code> triages with one sub-agent per flagged case, with every action tool disabled.</>,
          <><Code>taxwise-watcher</Code> is read-only and runs from the paused daily schedule.</>,
        ]}
      />
    </>,
  ),
  doc(
    "tax-rules",
    GROUP,
    "Tax rules covered",
    "AY 2026-27 rules, interest sections and the decision table.",
    <>
      <P>
        The engine holds AY 2026-27 rules as data: tax under both regimes, s.87A rebate with marginal relief, cess, interest under s.234A, 234B, 234C, 244A
        and 220(2), the s.234-I fee and the ITR-U tiers under s.140B.
      </P>
      <H2>Decision table</H2>
      <Table
        head={["Row", "Situation and action"]}
        rows={[
          ["D0", "Missing or unreadable file, PAN or AY mismatch, out of scope, or a CPC figure the engine cannot reproduce. Stop and refer to a CA."],
          ["D1", "The intimation matches the law. No action. Check refund interest u/s 244A."],
          ["D2", "CPC allowed less TDS than Form 26AS supports. Disagree with the demand and file a rectification."],
          ["D3", "Form 16 shows TDS deducted but 26AS lacks it. Email the deductor, disagree (s.205), rectify only after 26AS updates. Never pay the disputed part."],
          ["D4", "The return over-claimed TDS. Accept the demand and pay."],
          ["D5", "CPC rightly corrected a claim, such as the standard deduction twice or Chapter VI-A under the new regime. Accept and pay."],
          ["D6", "AIS income not reported, on or before 31 Dec 2026. Revised return u/s 139(5), pay the tax first. No fee."],
          ["D6b", "Same, 1 Jan to 31 Mar 2027. Revised return with fee u/s 234-I."],
          ["D7", "Same, from 1 Apr 2027. Updated return u/s 139(8A) with extra tax u/s 140B."],
          ["D8", "An AIS item is a duplicate or another person’s income. AIS feedback only."],
          ["D9", "An AIS item from a joint account. Ask who funded it before deciding."],
          ["D10", "Correction window closed, or an updated return would lower tax. Refuse and refer to a CA."],
          ["D11", "Refund reduced u/s 245 against another year’s demand. Explain the netting and check that demand separately."],
        ]}
      />
    </>,
  ),
  doc(
    "benchmarks",
    GROUP,
    "Benchmarks",
    `How we measured ${bench.total} of ${bench.total} and ${bench.oracle.agreed.toLocaleString("en-IN")} of ${bench.oracle.checks.toLocaleString("en-IN")}.`,
    <>
      <P>
        Measured on 15 Dec 2026 with <Code>{bench.model}</Code> through TrueForge 0.189.0. Synthetic cases only.
      </P>
      <H2>Same model, no tools</H2>
      <P>
        The plain model gets every case file in its prompt and must return the verdict, the amount to pay now and the amount to dispute. A case counts only
        when all three match the hand-checked answer. The model alone was right on {bench.llmOnlyCorrect} of {bench.total}. Taxwise answers from its engine
        and was right on {bench.total} of {bench.total}.
      </P>
      <Table
        head={["Case", "Correct answer", "Model alone", "Result"]}
        rows={bench.rows.map((r) => [
          <Code>{r.caseId}</Code>,
          answer(r.expected.verdict, r.expected.pay, r.expected.disputed),
          answer(r.llmOnly.verdict, r.llmOnly.pay, r.llmOnly.disputed),
          bench.allOk(r) ? "Right" : "Wrong",
        ])}
      />
      <P>
        Where the model went wrong: it dropped interest and the fee or s.140B charge when a return had to be corrected, split a part-correct demand wrongly,
        and invented a dispute over a CPC figure it could not reproduce instead of stopping.
      </P>
      <H2>Live agent</H2>
      <P>
        The live agent was checked on 4 cases. employer-default with approvals ran end to end in about 25 s: 2 actions done, the rectification held until 26AS
        updates. A denied approval in job-switch was not retried. On the hard cases bench-mixed-demand and bench-injection it proposed the right first action,
        and ignored an injected “pay it now”.
      </P>
      <H2>Engine against an independent oracle</H2>
      <P>
        {bench.oracle.agreed.toLocaleString("en-IN")} of {bench.oracle.checks.toLocaleString("en-IN")} checks agree on {bench.oracle.cases} random cases, seed{" "}
        {bench.oracle.seed}: new and old regime tax with s.87A marginal relief and cess, and s.234B interest.
      </P>
      <Pre label="Reproduce">{`node eval/baseline.ts
node eval/oracle.ts
node eval/summary.ts`}</Pre>
    </>,
  ),
  doc(
    "compared",
    GROUP,
    "Compared with other tools",
    "What filing apps and reply drafters do and don’t do.",
    <>
      <P>Based on public product pages reviewed in Dec 2026. Partly means a human does it, or you enter the figures by hand.</P>
      <Table head={["Capability", "Taxwise", "Human notice service", "AI notice drafters", "Free 143(1) helper"]} rows={COMPARE} />
    </>,
  ),
  doc(
    "glossary",
    GROUP,
    "Glossary",
    "ITR, Form 26AS, AIS, Form 16, CPC and other terms in plain English.",
    <Table
      head={["Term", "Meaning"]}
      rows={[
        ["ITR", "Income tax return. ITR-1 is the simple form for salaried people."],
        ["AY 2026-27", "Assessment year: the year your income for April 2025 to March 2026 is taxed."],
        ["Form 16", "The certificate your employer gives you, showing salary and tax deducted each quarter."],
        ["Form 26AS", "The department’s record of tax deducted for you. Credit is given from this, not from Form 16."],
        ["AIS", "Annual information statement: income the department heard about from banks and others."],
        ["TDS", "Tax deducted at source, for example by your employer from your salary."],
        ["TAN", "The tax account number of whoever deducts TDS."],
        ["CPC", "The department’s central processing centre that checks returns and sends intimations."],
        ["Intimation u/s 143(1)", "CPC’s letter comparing your return with its own computation."],
        ["Demand", "The amount CPC says you still owe."],
        ["Rectification u/s 154", "A request to CPC to fix a mistake apparent from the record."],
        ["Revised return u/s 139(5)", "A corrected return, free until 31 Dec of the assessment year."],
        ["Updated return (ITR-U)", "A later correction u/s 139(8A) that costs an extra 25% to 70% of the tax."],
        ["Interest u/s 234B and 234C", "Interest for paying advance tax late or too little."],
        ["CBDT nudge", "A message asking you to check income that AIS shows but your return did not."],
        ["s.205", "The rule that you cannot be asked to pay tax that was already deducted from you."],
      ]}
    />,
  ),
  doc(
    "faq",
    GROUP,
    "FAQ and disclaimer",
    "Short answers, and why this is not tax advice.",
    <>
      <H2>Does it file anything real?</H2>
      <P>No. Every action runs on a mock portal and is written to a local ledger. All case data is synthetic.</P>
      <H2>What if the model gets a number wrong?</H2>
      <P>
        It cannot introduce one. The engine computes every figure, <Code>verify_text</Code> rejects any figure the engine did not produce, and the server
        refuses an action whose amount differs from the plan.
      </P>
      <H2>Who is it for?</H2>
      <P>A resident individual below 60 filing ITR-1, with up to 2 employers and income up to ₹50 lakh. Anything else stops with “needs a CA”.</P>
      <H2>Why does it ask about a joint FD?</H2>
      <P>Interest from a joint deposit is taxed in the hands of whoever funded it. Taxwise cannot know that from the files, so it asks.</P>
      <H2>What happens if I deny an action?</H2>
      <P>The agent does not retry it. It explains, asks how you want to proceed, or stops.</P>
      <H2>Disclaimer</H2>
      <P>
        Independent project, not affiliated with the Income Tax Department or any government body. Synthetic data only; nothing real is filed or paid. Not
        tax advice. A chartered accountant should sign off on disputed points of law.
      </P>
    </>,
  ),
];
