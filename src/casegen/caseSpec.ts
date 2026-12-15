import { z } from "zod";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rupeesAmount = z.number().nonnegative();

const quarterSpec = z.object({
  deducted: rupeesAmount,
  in26as: rupeesAmount.optional(),
  status: z.enum(["F", "P", "U", "O"]).default("F"),
  remarks: z.string().default("-"),
});

export const caseSpecSchema = z
  .object({
  caseId: z.string().regex(/^[a-z0-9-]+$/),
  asOf: date,
  pan: z.string().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/),
  firstName: z.string(),
  lastName: z.string(),
  dob: date,
  regime: z.enum(["NEW", "OLD"]).default("NEW"),
  draft: z.boolean().default(false),
  draftIncludesLateCharges: z.boolean().default(true),
  filedOn: date.optional(),
  intimationOn: date.optional(),
  demandId: z.string().optional(),
  standardDeductionClaimed: rupeesAmount.optional(),
  employers: z
    .array(
      z.object({
        slug: z.string().regex(/^[a-z0-9-]+$/),
        name: z.string(),
        tan: z.string().regex(/^[A-Z]{4}[0-9]{5}[A-Z]$/),
        gross: rupeesAmount,
        quarters: z.array(quarterSpec).length(4),
        tdsClaimed: rupeesAmount.optional(),
      }),
    )
    .min(1)
    .max(2),
  otherIncome: z
    .object({ interestSavings: rupeesAmount.default(0), interestDeposits: rupeesAmount.default(0), dividends: rupeesAmount.default(0) })
    .default({ interestSavings: 0, interestDeposits: 0, dividends: 0 }),
  chapterVIA: z
    .object({ section80C: rupeesAmount.default(0), section80D: rupeesAmount.default(0), section80TTA: rupeesAmount.default(0) })
    .default({ section80C: 0, section80D: 0, section80TTA: 0 }),
  ais: z
    .array(
      z.object({
        infoCode: z.string(),
        description: z.string(),
        sourceName: z.string(),
        sourceId: z.string(),
        amount: rupeesAmount,
        remarks: z.string().default(""),
      }),
    )
    .default([]),
  selfAssessmentPaid: z.array(z.object({ date, amount: rupeesAmount })).default([]),
  cpcOverrides: z.record(z.string(), z.number()).default({}),
  adjustment245: z.object({ amount: rupeesAmount, ay: z.string() }).optional(),
  nudge: z.string().optional(),
  answers: z.record(z.string(), z.string()).optional(),
  edits: z.array(z.object({ file: z.string(), find: z.string(), replace: z.string() })).default([]),
  })
  .refine((s) => s.draft || s.filedOn !== undefined, { path: ["filedOn"], message: "filedOn is required unless draft is true" });

export type CaseSpec = z.infer<typeof caseSpecSchema>;
