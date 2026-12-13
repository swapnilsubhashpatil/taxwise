import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface LedgerEntry {
  seq: number;
  at: string;
  caseId: string;
  stepId: string;
  tool: string;
  args: Record<string, string | number>;
  acknowledgement: string;
  prevHash: string;
  hash: string;
}

const GENESIS = "0".repeat(64);

const entryHash = (e: Omit<LedgerEntry, "hash">) =>
  createHash("sha256").update(JSON.stringify([e.seq, e.at, e.caseId, e.stepId, e.tool, e.args, e.acknowledgement, e.prevHash])).digest("hex");

export class Ledger {
  private entries: LedgerEntry[] | null = null;
  private readonly path: string;

  constructor(path: string) {
    this.path = path;
  }

  async all(): Promise<LedgerEntry[]> {
    if (this.entries) return this.entries;
    try {
      this.entries = JSON.parse(await readFile(this.path, "utf8")) as LedgerEntry[];
    } catch {
      this.entries = [];
    }
    return this.entries;
  }

  async forCase(caseId: string): Promise<LedgerEntry[]> {
    return (await this.all()).filter((e) => e.caseId === caseId);
  }

  async append(entry: Pick<LedgerEntry, "caseId" | "stepId" | "tool" | "args">): Promise<LedgerEntry> {
    const entries = await this.all();
    const prevHash = entries.at(-1)?.hash ?? GENESIS;
    const seq = entries.length + 1;
    const at = new Date().toISOString();
    const acknowledgement = `TW-${entry.tool.slice(0, 4).toUpperCase()}-${createHash("sha256").update(`${prevHash}${seq}`).digest("hex").slice(0, 10).toUpperCase()}`;
    const base = { seq, at, ...entry, acknowledgement, prevHash };
    const full: LedgerEntry = { ...base, hash: entryHash(base) };
    entries.push(full);
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, JSON.stringify(entries, null, 2));
    return full;
  }

  async clear(): Promise<void> {
    this.entries = [];
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, "[]");
  }

  async verify(): Promise<{ ok: boolean; brokenAt: number | null }> {
    let prev = GENESIS;
    for (const e of await this.all()) {
      const { hash, ...rest } = e;
      if (e.prevHash !== prev || entryHash(rest) !== hash) return { ok: false, brokenAt: e.seq };
      prev = hash;
    }
    return { ok: true, brokenAt: null };
  }
}
