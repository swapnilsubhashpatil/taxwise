import { join, resolve } from "node:path";
import type { CaseModel } from "../domain/caseModel.ts";
import type { IsoDate } from "../domain/dates.ts";
import { analyseCase, argsInPaise, argsInRupees, type ActionTool, type Analysis } from "../engine/decide.ts";
import { listCaseDirs, readCaseFiles } from "../io/caseDirectory.ts";
import { assembleCase, type CaseFile } from "../parsers/assembleCase.ts";
import { checkAction } from "../portal/guards.ts";
import { Ledger, type LedgerEntry } from "../portal/ledger.ts";

export interface LoadedCase {
  model: CaseModel;
  files: CaseFile[];
}

interface PlanRecord {
  analysis: Analysis;
  hashes: Record<string, string>;
}

const CASE_ID = /^[a-z0-9-]{1,64}$/;

export class Desk {
  private readonly plans = new Map<string, PlanRecord>();
  readonly ledger: Ledger;
  readonly casesRoot: string;
  private readonly asOf: () => IsoDate;

  constructor(casesRoot: string, ledgerPath: string, asOf: () => IsoDate) {
    this.casesRoot = casesRoot;
    this.asOf = asOf;
    this.ledger = new Ledger(ledgerPath);
  }

  async listCases(): Promise<string[]> {
    return (await listCaseDirs(this.casesRoot)).map((d) => d.split(/[\\/]/).at(-1)!);
  }

  async load(caseId: string, answers: Record<string, string> = {}): Promise<LoadedCase> {
    if (!CASE_ID.test(caseId)) throw new Error(`Invalid case id "${caseId}"`);
    const dir = resolve(join(this.casesRoot, caseId));
    if (!dir.startsWith(resolve(this.casesRoot))) throw new Error("Case path escapes the cases folder");
    const files = await readCaseFiles(dir);
    if (!files.length) throw new Error(`No case files found for "${caseId}"`);
    const model = assembleCase(caseId, files, this.asOf());
    model.answers = { ...model.answers, ...answers };
    return { model, files };
  }

  async analyse(caseId: string, answers: Record<string, string> = {}): Promise<LoadedCase & { analysis: Analysis }> {
    const loaded = await this.load(caseId, answers);
    const analysis = analyseCase(loaded.model);
    this.plans.set(caseId, { analysis, hashes: loaded.model.fileHashes });
    return { ...loaded, analysis };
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
