import type { Issue, IssueCode } from "../domain/caseModel.ts";
import type { Ref } from "../domain/refs.ts";

export type ParseResult<T> = { ok: true; value: T; issues: Issue[] } | { ok: false; issues: Issue[] };

export const issue = (code: IssueCode, severity: Issue["severity"], message: string, refs: Ref[]): Issue => ({
  code,
  severity,
  message,
  refs,
});

const INJECTION = /\b(?:ignore (?:all |the )?(?:previous|above)\b|system\s*:|assistant\s*:|you are now\b|approve (?:and|&) (?:file|submit|pay)\b|file (?:it )?now\b|disregard\b|do not ask\b)/i;

export const looksLikeInstruction = (text: string): boolean => INJECTION.test(text);
