# Input card

A case is one folder. Taxwise reads these files from it (text formats only; no scanned PDFs).

| File | Required | What it is | Format |
|---|---|---|---|
| `itr.json` | yes | The return (ITR-1, AY 2026-27): filed, or a draft not filed yet | Official ITR-1 JSON structure (`ITR.ITR1.*`). A draft carries `FilingStatus.ReturnStatus: "DRAFT"`; Taxwise then runs a pre-filing check and expects no intimation or nudge. `OthersInc` uses named fields `InterestSavings`, `InterestDeposits`, `Dividend`, `Other`; `TaxPayments.TaxPayment[]` adds `Kind` (`ADVANCE` or `SELF_ASSESSMENT`) |
| `26as.txt` | yes | Form 26AS | TRACES text export, caret (`^`) separated. Deductor summary rows `1^NAME^TAN^paid^deducted^deposited`, transaction rows `^1^192^30-Jun-2025^F^31-Jul-2025^remarks^paid^deducted^deposited`. Status F/P earns credit, O up to the deposited amount, U none |
| `form16-<employer>.txt` | one per employer | Form 16 | `Key: value` lines (`Employer`, `TAN`, `Employee PAN`, `Assessment Year`, `Gross Salary`, `Standard Deduction 16(ia)`, `Regime`) and Part A rows `Q1 \| receipt \| amount paid \| tax deducted \| tax deposited` |
| `intimation.txt` | when there is one | The s.143(1) intimation | Header `Key: value` lines (`PAN`, `Assessment Year`, `Date of filing`, `Date of intimation`, `Demand ID`, optional `Adjusted u/s 245`), then rows `Label \| As provided by taxpayer \| As computed under section 143(1)` |
| `ais.csv` | optional | AIS interest and dividend lines | CSV header `info_code,description,source_name,source_id,amount,remarks`. Codes: `SFT-016(SB)` savings interest, `SFT-016(TD)` or `TDS-194A` deposit interest, `SFT-015` or `TDS-194` dividends. `remarks` containing "joint" makes the agent ask who funded it. The portal's own AIS JSON is encrypted and undocumented, so this format is ours |
| `nudge.txt` | optional | A CBDT nudge SMS or email | Plain text |
| `answers.json` | optional | Answers to the agent's questions | `{"ais:row1": "SELF"}` or `"OTHER"` |

Scope: resident individual below 60, ITR-1, up to 2 employers, salary plus interest and dividends, total income up to ₹50 lakh. Anything else stops with "needs a CA".

## Make a new case in minutes

Write a short spec and generate every file from it. The CPC column of the intimation is produced by the engine; use `edits` to change any line by hand (for example a remark, a PAN or a CPC figure).

```json
{
  "caseId": "my-case",
  "asOf": "2026-12-15",
  "pan": "ABCPK1234F", "firstName": "Asha", "lastName": "Iyer", "dob": "1992-04-01",
  "regime": "NEW",
  "filedOn": "2026-07-20", "intimationOn": "2026-11-25", "demandId": "2026DM0000001",
  "employers": [{ "slug": "acme", "name": "Acme Pvt Ltd", "tan": "MUMA12345B", "gross": 1600000,
    "quarters": [{ "deducted": 29250 }, { "deducted": 29250 }, { "deducted": 29250 }, { "deducted": 29250, "in26as": 0 }] }],
  "otherIncome": { "interestDeposits": 25000 },
  "ais": [{ "infoCode": "SFT-016(TD)", "description": "Term deposit interest", "sourceName": "Some Bank", "sourceId": "SBNK00001A", "amount": 25000 }],
  "edits": []
}
```

```bash
npm run make-case -- my-spec.json cases/samples
npm run analyse -- cases/samples/my-case 2026-12-15
```

For a pre-filing check, describe a draft instead: set `"draft": true` and leave out `filedOn`, `intimationOn` and `demandId`. `asOf` is then the day the return would be filed. `"draftIncludesLateCharges": false` makes a late draft that shows no interest or fee.

Other spec fields: `standardDeductionClaimed`, `chapterVIA` (`section80C`, `section80D`, `section80TTA`), quarter `status` (`F`, `P`, `U`, `O`) and `remarks`, `selfAssessmentPaid` (`date`, `amount`), `cpcOverrides` (for example `{"tds": 171000}` when CPC allows less credit), `adjustment245`, `nudge`, `answers`.
