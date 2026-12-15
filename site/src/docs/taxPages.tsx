import { Code, H2, Note, P, Table } from "./blocks";
import { doc } from "./docPage";
import { DecisionRows, Formula, Gate, Remedy, SlabBar, Timeline } from "./taxBlocks";

const GROUP = "Tax guide";

export const taxPages = [
  doc(
    "remedies",
    GROUP,
    "Remedies",
    "The seven things you can do about a notice, the law behind each, its deadline and what it costs.",
    <>
      <P>A notice rarely has one answer. The right remedy depends on why the figure changed, and often two remedies run in a fixed order.</P>
      <div className="mt-8">
        <Remedy name="Pay the demand" provision="s.143(1), s.220(2)" when="CPC is right: you claimed something you were not entitled to, or under-reported tax. Agree with the demand on the portal, then pay it by challan under minor head 400." deadline="30 days from the intimation" cost="The demand, plus 1% a month u/s 220(2) once the 30 days pass" tool="respond_outstanding_demand, pay_challan" />
        <Remedy name="Disagree with the demand" provision="s.205" when="The demand comes from TDS that was deducted from you but not credited. Under s.205 you cannot be made to pay tax already deducted from your income, so you disagree for that part and pay only the rest." deadline="30 days from the intimation" cost="Nothing" tool="respond_outstanding_demand" />
        <Remedy name="Employer TDS correction" provision="Form 24Q correction" when="Your employer deducted tax but deposited or reported it wrongly, so it is missing from Form 26AS or shows status U. Only the employer can fix this, by filing a correction statement." deadline="Ask at once. The rectification waits for it" cost="Nothing" tool="send_employer_email" />
        <Remedy name="Rectification" provision="s.154" when="CPC made a mistake apparent from the record, such as giving less TDS credit than Form 26AS supports. File it straight away for a CPC error, or after 26AS updates for an employer default." deadline="4 years from the end of the year of the intimation" cost="Nothing" tool="file_rectification" />
        <Remedy name="Revised return" provision="s.139(5)" when="You left out income or made an error in the return. Pay the extra tax first, then file the revised return." deadline="Free until 31 Dec 2026. With a fee to 31 Mar 2027" cost="Extra tax and interest. Fee of ₹1,000 or ₹5,000 after 31 Dec" tool="pay_challan, file_return" />
        <Remedy name="Updated return (ITR-U)" provision="s.139(8A), s.140B" when="The revision window has closed. An updated return can only add income, never lower tax or raise a refund." deadline="1 Apr 2027 to 31 Mar 2031" cost="Extra tax and interest, plus 25%, 50%, 60% or 70% of it, by year" tool="pay_challan, file_return" />
        <Remedy name="AIS feedback" provision="AIS compliance portal" when="An AIS line is a duplicate, belongs to someone else, or is wrongly classified. Feedback corrects the information without touching the return." deadline="Before you file or revise" cost="Nothing" tool="submit_ais_feedback" />
      </div>
      <H2>The cost of waiting</H2>
      <P>Sample case fd-interest-missed: ₹40,000 of FD interest was left out of the return. The same correction costs more each quarter.</P>
      <Timeline
        items={[
          { date: "Until 31 Dec 2026", title: "Revised return, no fee", detail: "Extra tax and s.234B/234C interest only", cost: "₹47,450", tone: "good" },
          { date: "1 Jan to 31 Mar 2027", title: "Revised return with fee", detail: "Adds the late fee and another quarter of interest", cost: "₹52,870", tone: "warn" },
          { date: "From 1 Apr 2027", title: "Updated return u/s 139(8A)", detail: "Adds the s.140B charge of 25% of tax and interest", cost: "₹61,400", tone: "bad" },
        ]}
      />
    </>,
  ),
  doc(
    "decision-table",
    GROUP,
    "Decision table",
    "How Taxwise picks the remedy and the order, row by row. Apply it by hand to check any answer.",
    <>
      <H2>First, can the case be handled at all</H2>
      <P>Taxwise checks these in order. A yes to any of them is row D0: it stops, says why, and drafts nothing.</P>
      <Gate
        checks={[
          { ask: "Is a required file missing or unreadable?", yes: "Stop with FILE_MISSING or FILE_UNREADABLE" },
          { ask: "Does a PAN or assessment year differ between files?", yes: "Stop with PAN_MISMATCH or AY_MISMATCH" },
          { ask: "Is total income above ₹50 lakh, or is it a foreign-asset nudge?", yes: "Stop with OUT_OF_SCOPE and refer to a CA" },
          { ask: "Does CPC show a figure no rule can reproduce?", yes: "Stop with UNEXPLAINED instead of guessing" },
          { ask: "Is an AIS line from a joint account?", yes: "Ask who funded it, row D9, before deciding anything" },
        ]}
      />
      <H2>Then, the rows</H2>
      <DecisionRows
        rows={[
          { row: "D0", when: "Missing or unreadable file, PAN or AY mismatch, out of scope, or an unexplained CPC figure", steps: [], law: "Stop and refer to a CA", stop: true },
          { row: "D1", when: "The intimation matches the law and there is no demand", steps: [], law: "Check refund interest u/s 244A" },
          { row: "D2", when: "Form 26AS supports the TDS, but CPC allowed less", steps: ["Disagree", "Rectify now"], law: "s.154, mistake apparent from the record" },
          { row: "D3", when: "Form 16 shows TDS deducted, but 26AS lacks it or shows status U", steps: ["Email employer", "Disagree", "Rectify after 26AS updates"], law: "s.205: never pay the disputed part" },
          { row: "D4", when: "Part of the demand is right, or the return over-claimed TDS", steps: ["Pay that part"], law: "Runs alongside D3 when a demand is mixed" },
          { row: "D5", when: "CPC rightly corrected a claim: standard deduction twice, Chapter VI-A under the new regime, a deduction above its cap", steps: ["Agree", "Pay"], law: "s.143(1)(a) adjustment. Agreeing cannot be undone" },
          { row: "D6", when: "AIS shows income the return left out, on or before 31 Dec 2026", steps: ["Pay extra tax", "Revised return"], law: "s.139(5), no fee" },
          { row: "D6b", when: "Same, from 1 Jan to 31 Mar 2027", steps: ["Pay extra tax and fee", "Revised return"], law: "s.139(5) with the late fee" },
          { row: "D7", when: "Same, from 1 Apr 2027", steps: ["Pay tax and s.140B charge", "Updated return"], law: "s.139(8A), 25% to 70% extra" },
          { row: "D8", when: "An AIS line is a duplicate or another person's income", steps: ["AIS feedback"], law: "No return change, no extra tax" },
          { row: "D9", when: "An AIS line is from a joint account", steps: ["Ask who funded it"], law: "Interest is taxed in the hands of whoever funded the deposit" },
          { row: "D10", when: "The correction window has closed, or ITR-U would lower tax", steps: [], law: "Refuse and refer to a CA", stop: true },
          { row: "D11", when: "The refund was reduced u/s 245 against another year's demand", steps: ["Explain the netting"], law: "Check that other demand on its own" },
        ]}
      />
      <H2>Splitting a demand that is partly right</H2>
      <P>
        Work out the demand as if the missing TDS had been credited, with its own s.234B and s.234C interest. That is the agreed amount, which you pay. The
        rest is disputed. In test case tc08 the demand is ₹63,940: ₹34,560 is agreed and ₹29,380 is disputed.
      </P>
    </>,
  ),
  doc(
    "tax-rules",
    GROUP,
    "Tax rules",
    "The AY 2026-27 rules the engine applies: slabs, rebate, cess, interest and rounding, with worked figures.",
    <>
      <H2>New regime slabs</H2>
      <P>The default regime. Standard deduction ₹75,000. Chapter VI-A deductions such as 80C and 80D are not allowed.</P>
      <SlabBar
        max={3000000}
        slabs={[
          { from: 0, to: 400000, rate: 0 },
          { from: 400000, to: 800000, rate: 0.05 },
          { from: 800000, to: 1200000, rate: 0.1 },
          { from: 1200000, to: 1600000, rate: 0.15 },
          { from: 1600000, to: 2000000, rate: 0.2 },
          { from: 2000000, to: 2400000, rate: 0.25 },
          { from: 2400000, to: 3000000, rate: 0.3 },
        ]}
      />
      <P>
        Rebate u/s 87A makes tax nil up to ₹12 lakh of income. Above ₹12 lakh, marginal relief caps the tax at the income above ₹12 lakh. Then add 4% cess
        and round to the nearest ₹10.
      </P>
      <H2>Old regime slabs</H2>
      <P>Standard deduction ₹50,000. 80C up to ₹1,50,000, 80D up to ₹25,000, 80TTA up to ₹10,000. Rebate up to ₹12,500 when income is up to ₹5 lakh.</P>
      <SlabBar
        max={3000000}
        slabs={[
          { from: 0, to: 250000, rate: 0 },
          { from: 250000, to: 500000, rate: 0.05 },
          { from: 500000, to: 1000000, rate: 0.2 },
          { from: 1000000, to: 3000000, rate: 0.3 },
        ]}
      />
      <H2>Interest and fees</H2>
      <P>Round the amount interest is charged on down to ₹100 (Rule 119A). Round each interest figure to the nearest ₹10. A part month counts as a full month.</P>
      <div className="my-6">
        <Formula name="s.234A" rule="Late return. 1% a month on tax still due, from 1 Aug 2026 to the filing date." example="Filed on time: nil" />
        <Formula name="s.234B" rule="Advance tax short. Applies when tax less TDS and advance tax is ₹10,000 or more. 1% a month from 1 Apr 2026 to the intimation date. A self-assessment payment reduces the amount from the next month." example="tc02: ₹37,700 × 1% × 8 months = ₹3,016, rounded ₹3,020" />
        <Formula name="s.234C" rule="Instalments short. Applies when tax on returned income less TDS is ₹10,000 or more. 15%, 45%, 75% and 100% due by Jun, Sep, Dec and Mar, at 1% for 3, 3, 3 and 1 months. Round each instalment on its own." example="tc02: ₹170 + ₹510 + ₹850 + ₹380 = ₹1,910" />
        <Formula name="s.220(2)" rule="Unpaid demand. 1% a month on the agreed demand from the 31st day after the intimation until paid." example="Agreed ₹21,810 unpaid for 2 months: ₹436, rounded ₹440" />
        <Formula name="s.244A" rule="Refund interest. 0.5% a month from 1 Apr 2026 when filed on time. Nil when the refund is below 10% of the tax." example="Refund ₹2,000 on tax ₹1,17,000: below 10%, nil" />
        <Formula name="s.234F" rule="Late filing fee. ₹5,000, or ₹1,000 when income is up to ₹5 lakh." example="Filed on time: nil" />
      </div>
      <Note>
        Deadlines use the date Taxwise runs on. To reproduce the documented figures, set <Code>TW_AS_OF=2026-12-15</Code>.
      </Note>
    </>,
  ),
  doc(
    "provisions",
    GROUP,
    "Provisions",
    "Every section Taxwise relies on, with its number in the new Income-tax Act 2025.",
    <>
      <P>The Income-tax Act 2025 renumbers the law from 1 Apr 2026. Notices for AY 2026-27 may cite either number, so Taxwise knows both.</P>
      <Table
        head={["Section", "Act 2025", "What it says", "Used for"]}
        rows={[
          ["143(1)", "270(1)", "CPC processes the return and sends an intimation", "Reading the notice"],
          ["154", "287", "Rectify a mistake apparent from the record", "D2, D3"],
          ["205", "401", "Tax deducted from you cannot be demanded from you again", "D3 dispute"],
          ["220(2)", "411", "1% a month on a demand left unpaid", "Cost of delay"],
          ["139(5)", "263(5)", "Revised return", "D6, D6b"],
          ["139(8A)", "263(6)", "Updated return, ITR-U", "D7"],
          ["140B", "267", "Tax and the extra charge on an updated return", "D7"],
          ["234A", "423", "Interest for a late return", "Replay"],
          ["234B", "424", "Interest for short advance tax", "Replay"],
          ["234C", "425", "Interest for short instalments", "Replay"],
          ["244A", "437", "Interest on refunds", "D1"],
          ["245", "438", "Refund set off against another year's demand", "D11"],
          ["87A", "156", "Rebate up to ₹12 lakh, new regime", "Tax"],
          ["16(ia)", "19", "Standard deduction, once per person", "D5"],
          ["115BAC", "202", "The new tax regime", "Tax, D5"],
        ]}
      />
      <P>
        The dispute under s.205 also rests on CBDT instruction F.No. 275/29/2014-IT(B) of 1 Jun 2015: a demand from a deductor's default is not to be
        enforced against the taxpayer.
      </P>
    </>,
  ),
];
