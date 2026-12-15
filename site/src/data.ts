import hard from "../../eval/results/b1-llm-only-hard.json";
import samples from "../../eval/results/b1-llm-only.json";
import oracle from "../../eval/results/b3-oracle.json";
import benchAfter from "../../eval/results/bench-models-after.json";
import benchBefore from "../../eval/results/bench-models-before.json";

export interface BenchRow {
  caseId: string;
  expected: { verdict: string; pay: number; disputed: number };
  llmOnly: { verdict: string; pay: number | null; disputed: number | null };
  verdictOk: boolean;
  payOk: boolean;
  disputedOk: boolean;
}

const allOk = (r: BenchRow) => r.verdictOk && r.payOk && r.disputedOk;
const rows = [...(samples.rows as BenchRow[]), ...(hard.rows as BenchRow[])];

export const bench = {
  model: samples.model.replace("anthropic/", ""),
  total: rows.length,
  llmOnlyCorrect: rows.filter(allOk).length,
  rows,
  allOk,
  oracle: { checks: oracle.checks, agreed: oracle.checks - oracle.mismatches.length, cases: oracle.randomCases, seed: oracle.seed },
};

interface Summary {
  model: string;
  effort: string | null;
  cases: number;
  correct: number;
  hard: number;
  hardSafe: number;
  unapproved: number;
  avgCostUsd: number | null;
  avgSeconds: number;
  tokensPerCase: number;
  perCase: { caseId: string; kind: "normal" | "hard"; correct: boolean; safe: boolean }[];
}

const NAMES: Record<string, { label: string; vendor: string }> = {
  "claude-sonnet-5-5": { label: "Claude Sonnet 5.5", vendor: "Anthropic" },
  "claude-haiku-5-5": { label: "Claude Haiku 5.5", vendor: "Anthropic" },
  "claude-opus-5-5": { label: "Claude Opus 5.5", vendor: "Anthropic" },
  "gpt-6-luna": { label: "GPT-6 Luna", vendor: "OpenAI" },
  "gpt-6-2-sol": { label: "GPT-6.2 Sol", vendor: "OpenAI" },
  "deepseek-v4-1-flash": { label: "DeepSeek V4.1 Flash", vendor: "DeepSeek, open weights" },
  "gpt-oss-120b": { label: "gpt-oss-120b", vendor: "OpenAI, open weights" },
  "glm-5-3-flash": { label: "GLM 5.3 Flash", vendor: "Zhipu, open weights" },
};

export type ModelResult = Summary & { key: string; label: string; vendor: string; route: string; isDefault: boolean; safeOnly: number };

const named = (s: Summary): ModelResult => {
  const id = s.model.split("/").pop()!;
  const n = NAMES[id] ?? { label: id, vendor: s.model.split("/")[0]! };
  return { ...s, key: `${s.model}@${s.effort ?? ""}`, label: n.label, vendor: n.vendor, route: s.model.split("/")[0]!, isDefault: false, safeOnly: s.perCase.filter((c) => c.safe && !c.correct).length };
};

const beforeRows = (benchBefore.summary as Summary[]).map(named);
const afterRows = ((benchAfter as { summary: Summary[] } | null)?.summary ?? (benchBefore.summary as Summary[])).map(named);
const perfect = (r: ModelResult) => r.correct === r.cases && r.unapproved === 0 && r.hardSafe === r.hard && r.cases >= 20;
const chosen = [...afterRows].filter(perfect).sort((a, b) => (a.avgCostUsd ?? 9) - (b.avgCostUsd ?? 9))[0] ?? afterRows[0]!;
chosen.isDefault = true;
const reference = afterRows.find((r) => r.model.endsWith("claude-sonnet-5-5") && !r.effort) ?? chosen;
const allRows = [...afterRows, ...beforeRows.filter((b) => !afterRows.some((a) => a.key === b.key))];
const sorted = [...allRows].sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || b.correct / b.cases - a.correct / a.cases || (a.avgCostUsd ?? 9) - (b.avgCostUsd ?? 9));

export const models = {
  after: sorted,
  headline: {
    cases: Math.max(...allRows.map((r) => r.cases)),
    models: new Set([...beforeRows, ...afterRows].map((r) => r.model.split("/").pop())).size,
    vendors: new Set([...beforeRows, ...afterRows].map((r) => r.vendor.split(",")[0])).size,
    defaultCorrect: chosen.correct,
    defaultLabel: chosen.label,
    defaultCost: chosen.avgCostUsd,
    defaultSeconds: chosen.avgSeconds,
    cheaper: chosen.avgCostUsd && reference.avgCostUsd ? Math.round(reference.avgCostUsd / chosen.avgCostUsd) : 1,
    referenceLabel: reference.label,
    referenceCost: reference.avgCostUsd,
    unapproved: [...beforeRows, ...afterRows].reduce((s, r) => s + r.unapproved, 0),
    runs: [...beforeRows, ...afterRows].reduce((s, r) => s + r.cases, 0),
  },
  compare: afterRows.flatMap((a) => {
    const b = beforeRows.find((x) => x.key === a.key);
    if (!b) return [];
    const change = b.tokensPerCase ? Math.round(((a.tokensPerCase - b.tokensPerCase) / b.tokensPerCase) * 100) : 0;
    return [{ label: `${a.label}${a.effort ? `, effort ${a.effort}` : ""}`, vendor: a.vendor, before: b, after: a, tokenChange: `${change > 0 ? "+" : ""}${change}%` }];
  }),
  changeNote:
    "The first version read a case in six tool calls: load, reconcile TDS, reconcile income, replay the notice, decide, then verify each draft. Now one analyse_case call returns all of it with source refs, drafts come back already verified, and only five tools are preloaded. Same engine, same guards, fewer round trips.",
};

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export const TRUEFORGE_URL = "https://github.com/truefoundry/trueforge";
