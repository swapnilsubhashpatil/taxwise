import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { CaseModel } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { assembleCase, type CaseFile } from "../parsers/assembleCase.ts";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export async function readCaseFiles(dir: string): Promise<CaseFile[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: CaseFile[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(json|txt|csv)$/i.test(entry.name) || entry.name === "expected.json" || entry.name === "spec.json") continue;
    const text = await readFile(join(dir, entry.name), "utf8");
    if (Buffer.byteLength(text) > MAX_FILE_BYTES) continue;
    files.push({ name: entry.name, text });
  }
  return files;
}

export async function loadCaseDir(dir: string, asOf: IsoDate): Promise<CaseModel> {
  return assembleCase(basename(dir), await readCaseFiles(dir), asOf);
}

export async function listCaseDirs(root: string): Promise<string[]> {
  const entries = await readdir(root, { withFileTypes: true });
  return entries.filter((e) => e.isDirectory()).map((e) => join(root, e.name)).sort();
}
