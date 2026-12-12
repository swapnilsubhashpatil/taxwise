import { mkdir, writeFile } from "node:fs/promises";
import { rupees } from "../src/domain/money.ts";
import { interest234B } from "../src/engine/interest.ts";
import { taxForTotalIncome } from "../src/engine/tax.ts";

function oracleNewRegimeTax(income: number): number {
  const i = Math.round(income / 10) * 10;
  const bands: [number, number, number][] = [
    [400000, 800000, 5], [800000, 1200000, 10], [1200000, 1600000, 15],
    [1600000, 2000000, 20], [2000000, 2400000, 25], [2400000, Infinity, 30],
  ];
  let tax = 0;
  for (const [lo, hi, pct] of bands) if (i > lo) tax += ((Math.min(i, hi) - lo) * pct) / 100;
  if (i <= 1200000) tax = Math.max(0, tax - Math.min(tax, 60000));
  else tax = Math.min(tax, i - 1200000);
  const withCess = tax * 1.04;
  return Math.round(withCess / 10) * 10;
}

function oracleOldRegimeTax(income: number): number {
  const i = Math.round(income / 10) * 10;
  let tax = 0;
  if (i > 250000) tax += (Math.min(i, 500000) - 250000) * 0.05;
  if (i > 500000) tax += (Math.min(i, 1000000) - 500000) * 0.2;
  if (i > 1000000) tax += (i - 1000000) * 0.3;
  if (i <= 500000) tax = Math.max(0, tax - 12500);
  return Math.round((tax * 1.04) / 10) * 10;
}

function oracle234B(assessed: number, monthsFromApril: number): number {
  if (assessed < 10000) return 0;
  const base = Math.floor(assessed / 100) * 100;
  return Math.round((base * monthsFromApril) / 100 / 10) * 10;
}

let seed = Number(process.env.KN_ORACLE_SEED ?? 20261215);
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};

const N = Number(process.env.KN_ORACLE_N ?? 500);
const mismatches: unknown[] = [];
let checks = 0;
for (let n = 0; n < N; n++) {
  const income = Math.round(random() * 5_000_000);
  for (const regime of ["NEW", "OLD"] as const) {
    checks++;
    const engine = taxForTotalIncome(rupees(income), regime) / 100;
    const oracle = regime === "NEW" ? oracleNewRegimeTax(income) : oracleOldRegimeTax(income);
    if (engine !== oracle) mismatches.push({ income, regime, engine, oracle });
  }
  const assessed = Math.round(random() * 300_000);
  const month = 1 + Math.floor(random() * 12);
  const determinedOn = `${month >= 4 ? 2026 : 2027}-${String(month).padStart(2, "0")}-15`;
  const months = month >= 4 ? month - 3 : month + 9;
  checks++;
  const engine234B = interest234B(rupees(assessed), [], determinedOn) / 100;
  const oracle234B_ = oracle234B(assessed, months);
  if (engine234B !== oracle234B_) mismatches.push({ assessed, determinedOn, engine: engine234B, oracle: oracle234B_ });
}

const summary = {
  benchmark: "B3 engine vs independent oracle",
  seed: Number(process.env.KN_ORACLE_SEED ?? 20261215),
  randomCases: N,
  checks,
  agreement: `${checks - mismatches.length}/${checks}`,
  mismatches: mismatches.slice(0, 20),
};
await mkdir("eval/results", { recursive: true });
await writeFile("eval/results/b3-oracle.json", `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
