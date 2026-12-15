import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { CaseModel } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { assembleCase, type CaseFile } from "../parsers/assembleCase.ts";

export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const META_FILE = "meta.json";

const SKIPPED = new Set(["expected.json", "spec.json", META_FILE]);

export interface CaseMetaFile {
  name: string;
  originalName: string;
  sha256: string;
  addedAt: string;
  replaced?: { sha256: string; at: string }[];
}

export interface CaseMeta {
  title: string | null;
  source: "uploaded" | "library" | "spec";
  createdAt: string;
  files: CaseMetaFile[];
}

export async function readCaseFiles(dir: string): Promise<CaseFile[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: CaseFile[] = [];
  for (const entry of entries) {
    if (!entry.isFile() || !/\.(json|txt|csv)$/i.test(entry.name) || SKIPPED.has(entry.name)) continue;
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
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  return entries.filter((e) => e.isDirectory()).map((e) => join(root, e.name)).sort();
}

export async function readCaseMeta(dir: string): Promise<CaseMeta | null> {
  try {
    return JSON.parse(await readFile(join(dir, META_FILE), "utf8")) as CaseMeta;
  } catch {
    return null;
  }
}

const sha = (text: string) => createHash("sha256").update(text).digest("hex");

export async function writeCaseFiles(
  dir: string,
  files: (CaseFile & { originalName?: string })[],
  base: Omit<CaseMeta, "files" | "createdAt"> | null,
): Promise<CaseMeta> {
  await mkdir(dir, { recursive: true });
  const now = new Date().toISOString();
  const meta: CaseMeta = (await readCaseMeta(dir)) ?? { title: base?.title ?? null, source: base?.source ?? "uploaded", createdAt: now, files: [] };
  for (const f of files) {
    await writeFile(join(dir, f.name), f.text);
    const hash = sha(f.text);
    const existing = meta.files.find((m) => m.name === f.name);
    if (!existing) meta.files.push({ name: f.name, originalName: f.originalName ?? f.name, sha256: hash, addedAt: now });
    else if (existing.sha256 !== hash) {
      existing.replaced = [...(existing.replaced ?? []), { sha256: existing.sha256, at: now }];
      Object.assign(existing, { sha256: hash, addedAt: now, originalName: f.originalName ?? f.name });
    }
  }
  await writeFile(join(dir, META_FILE), JSON.stringify(meta, null, 2));
  return meta;
}

export async function removeCaseFile(dir: string, name: string): Promise<void> {
  await rm(join(dir, name));
  const meta = await readCaseMeta(dir);
  if (meta) await writeFile(join(dir, META_FILE), JSON.stringify({ ...meta, files: meta.files.filter((f) => f.name !== name) }, null, 2));
}

export async function removeCaseDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}
