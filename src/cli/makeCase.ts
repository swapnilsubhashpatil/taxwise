import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { caseSpecSchema } from "../casegen/caseSpec.ts";
import { buildCaseFiles } from "../casegen/buildCase.ts";

const [specPath, outRoot = "cases"] = process.argv.slice(2);
if (!specPath) {
  console.error("Usage: npm run make-case -- <spec.json> [output-root]");
  process.exit(1);
}

const parsed = caseSpecSchema.safeParse(JSON.parse(await readFile(specPath, "utf8")));
if (!parsed.success) {
  console.error(`Invalid spec ${specPath}:\n${parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")}`);
  process.exit(1);
}

const dir = join(outRoot, parsed.data.caseId);
await mkdir(dir, { recursive: true });
for (const file of buildCaseFiles(parsed.data)) await writeFile(join(dir, file.name), file.text);
await writeFile(join(dir, "spec.json"), await readFile(specPath, "utf8"));
console.log(`Wrote case ${parsed.data.caseId} to ${dir} (from ${dirname(specPath)})`);
