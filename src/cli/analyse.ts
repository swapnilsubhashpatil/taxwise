import { loadCaseDir } from "../io/caseDirectory.ts";
import { analyseCase } from "../engine/decide.ts";

const [dir, asOf = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!dir) {
  console.error("Usage: npm run analyse -- <case-dir> [as-of YYYY-MM-DD]");
  process.exit(1);
}
const model = await loadCaseDir(dir, asOf);
const { plan, replay } = analyseCase(model);
console.log(JSON.stringify({ issues: model.issues, variances: replay?.variances.map((v) => ({ row: v.row, taxpayer: v.taxpayer.value / 100, cpc: v.cpc.value / 100, engine: v.engine.value / 100, reasons: v.reasons })), plan }, null, 2));
