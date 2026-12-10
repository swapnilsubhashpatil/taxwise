import type { Paise } from "./money.ts";

export type Ref = string;

export interface Figure {
  value: Paise;
  refs: Ref[];
}

export const fig = (value: Paise, ...refs: Ref[]): Figure => ({ value, refs });

export const sumFigures = (figures: Figure[]): Figure => ({
  value: figures.reduce((total, f) => total + f.value, 0),
  refs: [...new Set(figures.flatMap((f) => f.refs))],
});

export const ref = (file: string, locator: string): Ref => `${file}#${locator}`;
