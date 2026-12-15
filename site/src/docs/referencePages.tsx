import { Table } from "./blocks";
import { doc } from "./docPage";

const GROUP = "Tax guide";

export const referencePages = [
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
];
