import { join, resolve, sep } from "node:path";
import type { CaseModel } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { analyseCase, argsInPaise, argsInRupees, type ActionTool, type Analysis } from "../engine/decide.ts";
import { listCaseDirs, readCaseFiles, readCaseMeta, removeCaseDir, removeCaseFile, writeCaseFiles, type CaseMeta } from "../io/caseDirectory.ts";
import { assembleCase, type CaseFile } from "../parsers/assembleCase.ts";
import { checkAction } from "../portal/guards.ts";
import { Ledger, type LedgerEntry } from "../portal/ledger.ts";

export interface LoadedCase {
  model: CaseModel;
  files: CaseFile[];
}

export type CaseSource = "sample" | "uploaded";

export interface CaseEntry {
  id: string;
  dir: string;
  source: CaseSource;
}

interface PlanRecord {
  analysis: Analysis;
  hashes: Record<string, string>;
}

export interface DeskOptions {
  uploadsRoot?: string;
  libraryRoot?: string;
}

const CASE_ID = /^[a-z0-9-]{1,64}$/;

export const isCaseId = (id: string) => CASE_ID.test(id);

const inside = (root: string, dir: string) => resolve(dir).startsWith(resolve(root) + sep);

export class Desk {
  private readonly plans = new Map<string, PlanRecord>();
  readonly ledger: Ledger;
  readonly casesRoot: string;
  readonly uploadsRoot: string | null;
  readonly libraryRoot: string | null;
  private readonly asOf: () => IsoDate;

  constructor(casesRoot: string, ledgerPath: string, asOf: () => IsoDate, options: DeskOptions = {}) {
    this.casesRoot = casesRoot;
    this.uploadsRoot = options.uploadsRoot ?? null;
    this.libraryRoot = options.libraryRoot ?? null;
    this.asOf = asOf;
    this.ledger = new Ledger(ledgerPath);
  }

  async entries(): Promise<CaseEntry[]> {
    const roots: [string, CaseSource][] = [[this.casesRoot, "sample"]];
    if (this.uploadsRoot) roots.push([this.uploadsRoot, "uploaded"]);
    const seen = new Set<string>();
    const out: CaseEntry[] = [];
    for (const [root, source] of roots) {
      for (const dir of await listCaseDirs(root)) {
        const id = dir.split(/[\\/]/).at(-1)!;
        if (!CASE_ID.test(id) || seen.has(id)) continue;
        seen.add(id);
        out.push({ id, dir, source });
      }
    }
    return out;
  }

  async listCases(): Promise<string[]> {
    return (await this.entries()).map((e) => e.id);
  }

  async entry(caseId: string): Promise<CaseEntry> {
    if (!CASE_ID.test(caseId)) throw new Error(`Invalid case id "${caseId}"`);
    const found = (await this.entries()).find((e) => e.id === caseId);
    if (!found) throw new Error(`No case "${caseId}" on the desk`);
    return found;
  }

  async meta(caseId: string): Promise<CaseMeta | null> {
    return readCaseMeta((await this.entry(caseId)).dir);
  }

  async load(caseId: string, answers: Record<string, string> = {}): Promise<LoadedCase> {
    const { dir } = await this.entry(caseId);
    const files = await readCaseFiles(dir);
    if (!files.length) throw new Error(`No case files found for "${caseId}"`);
    const model = assembleCase(caseId, files, this.asOf());
    model.answers = { ...model.answers, ...answers };
    return { model, files };
  }

  async analyse(caseId: string, answers: Record<string, string> = {}): Promise<LoadedCase & { analysis: Analysis }> {
    const loaded = await this.load(caseId, answers);
    return { ...loaded, analysis: analyseCase(loaded.model) };
  }

  async decide(caseId: string, answers: Record<string, string> = {}): Promise<LoadedCase & { analysis: Analysis }> {
    const result = await this.analyse(caseId, answers);
    this.plans.set(caseId, { analysis: result.analysis, hashes: result.model.fileHashes });
    return result;
  }

  preview(caseId: string, files: CaseFile[]): LoadedCase & { analysis: Analysis } {
    const model = assembleCase(caseId, files, this.asOf());
    return { model, files, analysis: analyseCase(model) };
  }

  async freeId(wanted: string): Promise<string> {
    const base = wanted.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 56) || "case";
    const taken = new Set(await this.listCases());
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  }

  private uploadDir(caseId: string): string {
    if (!this.uploadsRoot) throw new Error("Uploads are not enabled on this desk");
    if (!CASE_ID.test(caseId)) throw new Error(`Invalid case id "${caseId}"`);
    const dir = join(this.uploadsRoot, caseId);
    if (!inside(this.uploadsRoot, dir)) throw new Error("Case path escapes the uploads folder");
    return dir;
  }

  private async editable(caseId: string): Promise<string> {
    const e = await this.entry(caseId);
    if (e.source !== "uploaded") throw new Error(`"${caseId}" is a built-in sample and cannot be changed from the console. Import a copy instead.`);
    return this.uploadDir(caseId);
  }

  async createCase(caseId: string, files: (CaseFile & { originalName?: string })[], meta: { title: string | null; source: CaseMeta["source"] }): Promise<CaseMeta> {
    if ((await this.listCases()).includes(caseId)) throw new Error(`A case called "${caseId}" already exists`);
    if (!files.length) throw new Error("A case needs at least one document");
    return writeCaseFiles(this.uploadDir(caseId), files, meta);
  }

  async putFiles(caseId: string, files: (CaseFile & { originalName?: string })[]): Promise<CaseMeta> {
    const dir = await this.editable(caseId);
    return writeCaseFiles(dir, files, null);
  }

  async removeFile(caseId: string, name: string): Promise<void> {
    const dir = await this.editable(caseId);
    const files = await readCaseFiles(dir);
    if (!files.some((f) => f.name === name)) throw new Error(`No document "${name}" in ${caseId}`);
    await removeCaseFile(dir, name);
  }

  async deleteCase(caseId: string): Promise<void> {
    const dir = await this.editable(caseId);
    this.plans.delete(caseId);
    await removeCaseDir(dir);
  }

  async library(): Promise<{ id: string; dir: string }[]> {
    if (!this.libraryRoot) return [];
    return (await listCaseDirs(this.libraryRoot)).map((dir) => ({ id: dir.split(/[\\/]/).at(-1)!, dir })).filter((e) => CASE_ID.test(e.id));
  }

  async importFromLibrary(libraryId: string): Promise<string> {
    const item = (await this.library()).find((l) => l.id === libraryId);
    if (!item) throw new Error(`No library case "${libraryId}"`);
    const id = await this.freeId(libraryId);
    const files = await readCaseFiles(item.dir);
    const { model } = this.preview(id, files);
    await this.createCase(id, files, { title: model.filed?.name ?? null, source: "library" });
    return id;
  }

  async reset(): Promise<void> {
    this.plans.clear();
    await this.ledger.clear();
  }

  planFor(caseId: string): Analysis | undefined {
    return this.plans.get(caseId)?.analysis;
  }

  async execute(tool: ActionTool, caseId: string, stepId: string, rupeeArgs: Record<string, unknown>): Promise<{ ok: true; entry: LedgerEntry } | { ok: false; code: string; message: string }> {
    const record = this.plans.get(caseId);
    const current = await this.load(caseId).catch(() => null);
    const done = await this.ledger.forCase(caseId);
    const result = checkAction({
      tool,
      stepId,
      args: argsInPaise(rupeeArgs),
      plan: record?.analysis.plan,
      planHashes: record?.hashes,
      currentHashes: current?.model.fileHashes ?? {},
      done,
    });
    if (!result.ok) return result;
    const entry = await this.ledger.append({ caseId, stepId, tool, args: argsInRupees(result.step.args) });
    return { ok: true, entry };
  }
}
