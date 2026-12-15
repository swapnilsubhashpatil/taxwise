import type { ActionStep, ActionTool, Plan } from "../engine/decide.ts";
import type { LedgerEntry } from "./ledger.ts";

export type GuardCode = "NO_PLAN" | "UNKNOWN_STEP" | "WRONG_TOOL" | "PLAN_MISMATCH" | "STALE_CASE" | "BLOCKED_PREREQ" | "OUT_OF_ORDER" | "ALREADY_DONE";

export type GuardResult = { ok: true; step: ActionStep } | { ok: false; code: GuardCode; message: string };

export interface GuardInput {
  tool: ActionTool;
  stepId: string;
  args: Record<string, string | number>;
  plan: Plan | undefined;
  planHashes: Record<string, string> | undefined;
  currentHashes: Record<string, string>;
  done: LedgerEntry[];
}

export function checkAction(input: GuardInput): GuardResult {
  const { plan } = input;
  if (!plan) return fail("NO_PLAN", "Run decide_actions for this case first; actions must follow the engine's plan.");
  const step = plan.steps.find((s) => s.id === input.stepId);
  if (!step) return fail("UNKNOWN_STEP", `Step ${input.stepId} is not in the current plan.`);
  if (step.tool !== input.tool) return fail("WRONG_TOOL", `Step ${step.id} uses ${step.tool}, not ${input.tool}.`);
  if (input.done.some((e) => e.stepId === step.id)) return fail("ALREADY_DONE", `Step ${step.id} was already executed.`);

  const mismatched = Object.entries(step.args).filter(([key, expected]) => String(input.args[key] ?? "") !== String(expected));
  if (mismatched.length) {
    const detail = mismatched.map(([k, v]) => `${k}: expected ${v}, got ${input.args[k] ?? "(missing)"}`).join("; ");
    return fail("PLAN_MISMATCH", `Arguments differ from the engine's plan (${detail}).`);
  }

  const changed = Object.keys({ ...input.planHashes, ...input.currentHashes }).filter((f) => input.planHashes?.[f] !== input.currentHashes[f]);
  if (changed.length) return fail("STALE_CASE", `Case files changed since the plan was made (${changed.join(", ")}). Run decide_actions again.`);

  if (step.blockedUntil) return fail("BLOCKED_PREREQ", `Step ${step.id} must wait until ${step.blockedUntil}.`);

  const pending = plan.steps.filter((s) => s.order < step.order && !s.blockedUntil && !input.done.some((e) => e.stepId === s.id));
  if (pending.length) return fail("OUT_OF_ORDER", `Do ${pending.map((s) => `${s.id} (${s.tool})`).join(", ")} first.`);

  return { ok: true, step };
}

const fail = (code: GuardCode, message: string): GuardResult => ({ ok: false, code, message });
