export interface SourceRef {
  file: string;
  line: number | null;
}

const squash = (s: string) => s.toLowerCase().replace(/u\/s/g, "").replace(/[^a-z0-9]/g, "");

const isSubsequence = (needle: string, hay: string) => {
  let i = 0;
  for (const ch of hay) if (ch === needle[i]) i++;
  return i === needle.length;
};

function rowLine(text: string, key: string): number | null {
  const want = squash(key);
  const rows = text
    .split("\n")
    .map((line, i) => ({ i, line }))
    .filter((r) => r.line.includes("|"))
    .map((r) => ({ i: r.i, label: squash(r.line.split("|")[0]) }));
  const exact = rows.find((r) => r.label === want);
  if (exact) return exact.i + 1;
  const loose = rows.filter((r) => isSubsequence(want, r.label)).sort((a, b) => a.label.length - b.label.length)[0];
  return loose ? loose.i + 1 : null;
}

export function resolveRef(ref: string, files: { name: string; text: string }[]): SourceRef | null {
  const [file, anchor = ""] = ref.split("#");
  const source = files.find((f) => f.name === file);
  if (!source) return null;
  const lineMatch = /^L(\d+)$/.exec(anchor);
  if (lineMatch) return { file, line: Number(lineMatch[1]) };
  const csvRow = /^row(\d+)$/.exec(anchor);
  if (csvRow) return { file, line: Number(csvRow[1]) + 1 };
  const intimationRow = /^row:([^/]+)/.exec(anchor);
  if (intimationRow) return { file, line: rowLine(source.text, intimationRow[1]) };
  return { file, line: null };
}
