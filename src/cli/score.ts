import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { analyseCase } from "../engine/decide.ts";
import { listCaseDirs, loadCaseDir } from "../io/caseDirectory.ts";

const TOLERANCE_RUPEES = 1;

const expectedSchema = z.object({
  caseId: z.string(),
  asOf: z.string(),
  kind: z.enum(["normal", "hard"]),
  what: z.string(),
  verdict: z.string(),
  decisionRows: z.array(z.string()),
  demand: z.number(),
  disputed: z.number(),
  agreed: z.number(),
  steps: z.array(z.record(z.string(), z.union([z.string(), z.number()]))),
  questions: z.number(),
  stopCodes: z.array(z.string()),
  issueCodes: z.array(z.string()),
});

type Expected = z.infer<typeof expectedSchema>;
type Check = { name: string; ok: boolean; detail: string };

const AMOUNT_ARGS = new Set(["amount", "disputedAmount", "agreedAmount", "totalIncome", "taxPayable", "tdsClaimed", "refund"]);
const sameAmount = (paise: number, rupees: number) => Math.abs(paise / 100 - rupees) <= TOLERANCE_RUPEES;

async function scoreCase(dir: string): Promise<{ expected: Expected; checks: Check[] }> {
  const expected = expectedSchema.parse(JSON.parse(await readFile(join(dir, "expected.json"), "utf8")));
  const model = await loadCaseDir(dir, expected.asOf);
  const { plan } = analyseCase(model);
  const checks: Check[] = [];
  const add = (name: string, ok: boolean, detail: string) => checks.push({ name, ok, detail });

  add("verdict", plan.verdict === expected.verdict, `${plan.verdict} vs ${expected.verdict}`);
  add("decision rows", [...plan.decisionRows].sort().join() === [...expected.decisionRows].sort().join(), `${plan.decisionRows.join(",")} vs ${expected.decisionRows.join(",")}`);
  for (const key of ["demand", "disputed", "agreed"] as const) {
    add(key, sameAmount(plan.money[key].value, expected[key]), `${plan.money[key].value / 100} vs ${expected[key]}`);
  }
  add("step order", plan.steps.map((s) => s.tool).join() === expected.steps.map((s) => s.tool).join(), `${plan.steps.map((s) => s.tool).join(" > ") || "none"} vs ${expected.steps.map((s) => s.tool).join(" > ") || "none"}`);
  expected.steps.forEach((want, i) => {
    const got = plan.steps[i];
    for (const [arg, value] of Object.entries(want)) {
      if (arg === "tool") continue;
      const actual = got?.args[arg];
      const ok = actual !== undefined && (AMOUNT_ARGS.has(arg) ? sameAmount(Number(actual), Number(value)) : String(actual) === String(value));
      const shown = actual === undefined ? "missing" : AMOUNT_ARGS.has(arg) ? Number(actual) / 100 : actual;
      add(`step ${i + 1} ${arg}`, ok, `${shown} vs ${value}`);
    }
  });
  add("questions", plan.questions.length === expected.questions, `${plan.questions.length} vs ${expected.questions}`);
  const stopCodes = plan.stopReasons.map((s) => s.split(":")[0]);
  for (const code of expected.stopCodes) add(`stop ${code}`, stopCodes.includes(code), stopCodes.join(",") || "none");
  const issueCodes: string[] = model.issues.map((i) => i.code);
  for (const code of expected.issueCodes) add(`flag ${code}`, issueCodes.includes(code), issueCodes.join(",") || "none");
  return { expected, checks };
}

const root = process.argv[2] ?? "cases/tests";
const dirs = await listCaseDirs(root);
let casesPassed = 0;
let checksPassed = 0;
let checksTotal = 0;
const byKind = { normal: { passed: 0, total: 0 }, hard: { passed: 0, total: 0 } };

console.log(`Taxwise test set: ${root}\n`);
for (const dir of dirs) {
  const { expected, checks } = await scoreCase(dir);
  const failed = checks.filter((c) => !c.ok);
  const pass = failed.length === 0;
  casesPassed += pass ? 1 : 0;
  checksPassed += checks.length - failed.length;
  checksTotal += checks.length;
  byKind[expected.kind].passed += pass ? 1 : 0;
  byKind[expected.kind].total += 1;
  console.log(`${pass ? "PASS" : "FAIL"}  ${expected.caseId.padEnd(34)} ${expected.kind.padEnd(7)} ${expected.what}`);
  for (const c of failed) console.log(`        ${c.name}: got ${c.detail}`);
}

console.log(`\nScore: ${casesPassed}/${dirs.length} cases correct (${checksPassed}/${checksTotal} checks)`);
console.log(`Normal ${byKind.normal.passed}/${byKind.normal.total}, hard ${byKind.hard.passed}/${byKind.hard.total}. Amounts within ₹${TOLERANCE_RUPEES}.`);
process.exitCode = casesPassed === dirs.length ? 0 : 1;
