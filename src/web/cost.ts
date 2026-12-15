export interface Price {
  input: number;
  output: number;
  cacheRead: number;
}

const PRICES_USD_PER_MTOK: Record<string, Price> = {
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01 },
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
};

export const PRICES_AS_OF = "2026-12-16";

export const priceFor = (model: string): Price | null => PRICES_USD_PER_MTOK[model.split("/").pop() ?? model] ?? null;

export function costUsd(model: string, m: { inputTokens: number; outputTokens: number; cacheReadTokens: number } | null): number | null {
  const p = priceFor(model);
  if (!p || !m) return null;
  const uncached = Math.max(0, m.inputTokens - m.cacheReadTokens);
  return (uncached * p.input + m.outputTokens * p.output + m.cacheReadTokens * p.cacheRead) / 1_000_000;
}
