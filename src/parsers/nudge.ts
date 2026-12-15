import type { Nudge } from "../domain/caseModel.ts";

export function parseNudge(text: string, file = "nudge.txt"): Nudge {
  const t = text.toLowerCase();
  const category: Nudge["category"] = /foreign|schedule fa|overseas/.test(t)
    ? "FOREIGN_ASSET"
    : /deduction|80g|80ggc|80c|80d|hra/.test(t)
      ? "DEDUCTION"
      : /ais|annual information|mismatch|not match|high.value/.test(t)
        ? "AIS_MISMATCH"
        : "OTHER";
  return { text: text.trim(), category, ref: `${file}#L1` };
}
