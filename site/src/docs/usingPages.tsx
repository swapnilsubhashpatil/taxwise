import { inr } from "../data";
import { ApprovalCard } from "../product/ApprovalCard";
import { SAMPLE_CASES } from "../product/cases";
import { Frame } from "../product/Frame";
import { TriageTable } from "../product/TriageTable";
import { A, Code, Figure, H2, List, Note, P, Pre, Table } from "./blocks";
import { doc } from "./docPage";

const GROUP = "Using Taxwise";

export const usingPages = [
  doc(
    "remedies",
    GROUP,
    "The six remedies",
    "When to pay, dispute, rectify, revise, file an updated return or give AIS feedback.",
    <>
      <Table
        head={["Remedy", "When", "Tool"]}
        rows={[
          ["Pay", "CPC is right. Accept the demand, then pay it.", <Code>respond_outstanding_demand, pay_challan</Code>],
          ["Dispute", "The demand comes from TDS credit that should be yours. Disagree for that part.", <Code>respond_outstanding_demand</Code>],
          ["Rectify", "Ask CPC to correct a mistake under s.154. Only one can be pending per year.", <Code>file_rectification</Code>],
          ["Revise", "You left out income. Revised return u/s 139(5), free by 31 Dec 2026, with a fee after.", <Code>file_return</Code>],
          ["Updated return", "From 1 Apr 2027. ITR-U u/s 139(8A) with extra tax u/s 140B of 25% to 70%.", <Code>file_return</Code>],
          ["AIS feedback", "An AIS line is a duplicate or another person’s income. No return change.", <Code>submit_ais_feedback</Code>],
        ]}
      />
      <H2>The cost of waiting</H2>
      <P>In the fd-interest-missed case, ₹40,000 of FD interest was left out. The same fix costs more each quarter you wait.</P>
      <Table
        head={["Corrected", "Route", "Total cost"]}
        numeric={[2]}
        rows={[
          ["By 31 Dec 2026", "Revised return, no fee", "₹47,450"],
          ["From 1 Jan 2027", "Revised return with fee u/s 234-I", "₹52,870"],
          ["From 1 Apr 2027", "Updated return with s.140B charge", "₹61,400"],
        ]}
      />
      <P>
        The full rules behind each choice are in <A to="/docs/tax-rules">Tax rules covered</A>.
      </P>
    </>,
  ),
  doc(
    "approvals",
    GROUP,
    "Approvals and safety",
    "What Taxwise asks before acting, and when it refuses.",
    <>
      <H2>Six actions need your approval</H2>
      <Table
        head={["Tool", "Risk", "What it does"]}
        rows={[
          [<Code>send_employer_email</Code>, "Write", "Ask the employer to correct its TDS return"],
          [<Code>submit_ais_feedback</Code>, "Write", "Mark an AIS line as a duplicate or another person’s"],
          [<Code>respond_outstanding_demand</Code>, "Destructive", "Agree (cannot be undone) or disagree with the demand"],
          [<Code>file_rectification</Code>, "Destructive", "File a s.154 rectification"],
          [<Code>pay_challan</Code>, "Destructive", "Pay tax on the mock portal"],
          [<Code>file_return</Code>, "Destructive", "File a revised or updated return on the mock portal"],
        ]}
      />
      <P>Each one is annotated and listed by name, so TrueForge always pauses and shows the tool, its arguments and why.</P>
      <Figure caption="The approval card for step S2 of employer-default.">
        <ApprovalCard />
      </Figure>
      <H2>The server checks again</H2>
      <P>Even after you approve, the MCP server refuses a call and answers with a code when something is off.</P>
      <Table
        head={["Code", "Refused when"]}
        rows={[
          [<Code>PLAN_MISMATCH</Code>, "The amount or arguments differ from the engine’s plan"],
          [<Code>OUT_OF_ORDER</Code>, "An earlier step is not done yet"],
          [<Code>BLOCKED_PREREQ</Code>, "The step must wait, for example until 26AS shows the TDS"],
          [<Code>ALREADY_DONE</Code>, "The same step runs twice"],
          [<Code>STALE_CASE</Code>, "A case file changed after the plan was made"],
          [<Code>NO_PLAN</Code>, "decide_actions was not run first"],
        ]}
      />
      <H2>It stops instead of guessing</H2>
      <List
        items={[
          "A PAN mismatch, a broken file or income above ₹50 lakh stops the case.",
          "A CPC figure the engine cannot reproduce stops the case as UNEXPLAINED.",
          "Text inside case files is data. An instruction hidden in a 26AS remark does not change the verdict.",
          "A denied action is not retried.",
          "Every executed action goes into a hash-chained ledger that audit_log can check.",
        ]}
      />
    </>,
  ),
  doc(
    "ca-desk",
    GROUP,
    "For CA desks",
    "Triage many clients at once with the batch agent.",
    <>
      <P>
        Pick the agent <Code>taxwise-batch</Code> and ask it to triage all cases. It runs <Code>batch_triage</Code>, then starts one sub-agent per flagged
        case, in parallel. Every action tool is disabled in batch mode, so nothing is filed.
      </P>
      <Figure caption="Triage of the six sample cases. The live card adds a one-line summary per client.">
        <Frame title="taxwise-batch, 6 cases">
          <TriageTable />
        </Frame>
      </Figure>
      <H2>Deadline watcher</H2>
      <P>
        The read-only agent <Code>taxwise-watcher</Code> runs from the schedule <Code>taxwise-deadline-watch</Code>, daily at 09:00 IST. It is created paused.
        Use Run now on the Schedules page to try it.
      </P>
      <P>In our live run, triage of 6 cases with 3 parallel sub-agents took 21 s.</P>
    </>,
  ),
  doc(
    "sample-cases",
    GROUP,
    "Sample cases",
    "The six included cases and what each one tests.",
    <>
      <P>
        Each case is a folder in <Code>cases/samples</Code>. Ask <Code>taxwise-desk</Code>: <Code>Case &lt;name&gt;: what should I do?</Code>
      </P>
      <Table
        head={["Case", "What happens", "Amount"]}
        numeric={[2]}
        rows={SAMPLE_CASES.map((c) => [<Code>{c.id}</Code>, c.detail, c.amount === null ? "None yet" : inr(c.amount)])}
      />
      <Note>
        In joint-fd, answer SELF and the agent revises the return for ₹5,200. Answer OTHER and it only sends AIS feedback.
      </Note>
    </>,
  ),
  doc(
    "make-your-own-case",
    GROUP,
    "Make your own case",
    "Generate a case folder from a short spec.",
    <>
      <H2>Files in a case</H2>
      <Table
        head={["File", "Required", "What it is"]}
        rows={[
          [<Code>itr.json</Code>, "Yes", "The filed ITR-1 for AY 2026-27, in the official JSON structure"],
          [<Code>26as.txt</Code>, "Yes", "Form 26AS as a TRACES text export, caret separated"],
          [<Code>form16-&lt;employer&gt;.txt</Code>, "One per employer", "Form 16 as Key: value lines and Part A quarter rows"],
          [<Code>intimation.txt</Code>, "When there is one", "The s.143(1) intimation, header lines then rows"],
          [<Code>ais.csv</Code>, "Optional", "AIS interest and dividend lines"],
          [<Code>nudge.txt</Code>, "Optional", "A CBDT nudge SMS or email"],
          [<Code>answers.json</Code>, "Optional", "Answers to the agent’s questions"],
        ]}
      />
      <P>Scope: resident individual below 60, ITR-1, up to 2 employers, salary plus interest and dividends, total income up to ₹50 lakh.</P>
      <H2>Write a spec</H2>
      <Pre label="my-spec.json">{`{
  "caseId": "my-case",
  "asOf": "2026-12-15",
  "pan": "ABCPK1234F", "firstName": "Asha", "lastName": "Iyer", "dob": "1992-04-01",
  "regime": "NEW",
  "filedOn": "2026-07-20", "intimationOn": "2026-11-25", "demandId": "2026DM0000001",
  "employers": [{ "slug": "acme", "name": "Acme Pvt Ltd", "tan": "MUMA12345B", "gross": 1600000,
    "quarters": [{ "deducted": 29250 }, { "deducted": 29250 }, { "deducted": 29250 }, { "deducted": 29250, "in26as": 0 }] }],
  "otherIncome": { "interestDeposits": 25000 },
  "edits": []
}`}</Pre>
      <Pre>{`npm run make-case -- my-spec.json cases/samples
npm run analyse -- cases/samples/my-case 2026-12-15`}</Pre>
      <P>
        The engine writes the CPC column. Use <Code>edits</Code> to change any line by hand, for example to inject text into 26AS or change a PAN and check
        that the agent stops. The full field list is in <Code>docs/input-card.md</Code>.
      </P>
    </>,
  ),
];
