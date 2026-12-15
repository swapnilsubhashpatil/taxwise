import type { ReactNode } from "react";
import { RefChip } from "./RefChip.tsx";

type Block =
  | { kind: "p" | "h"; text: string }
  | { kind: "ul" | "ol"; items: string[] }
  | { kind: "table"; rows: string[][] }
  | { kind: "code"; lang: string; text: string };

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\b[\w-]+\.(?:txt|csv|json)#[^\s,;)`]+)/g;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i} className="font-medium text-text">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) {
      const code = part.slice(1, -1);
      return /^[\w-]+\.(txt|csv|json)#/.test(code) ? <RefChip key={i} value={code} /> : <code key={i} className="figure rounded-[4px] bg-frame px-1 text-xs">{code}</code>;
    }
    if (/^[\w-]+\.(txt|csv|json)#/.test(part)) return <RefChip key={i} value={part.replace(/[.:]$/, "")} />;
    return part;
  });
}

function parse(source: string): Block[] {
  const blocks: Block[] = [];
  const lines = source.replace(/\r/g, "").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = /^```(\w*)/.exec(line);
    if (fence) {
      const body: string[] = [];
      while (++i < lines.length && !lines[i].startsWith("```")) body.push(lines[i]);
      blocks.push({ kind: "code", lang: fence[1], text: body.join("\n") });
      continue;
    }
    if (!line.trim()) continue;
    if (/^#{1,6}\s/.test(line)) {
      blocks.push({ kind: "h", text: line.replace(/^#+\s/, "") });
      continue;
    }
    if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      for (; i < lines.length && lines[i].trim().startsWith("|"); i++) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(lines[i])) continue;
        rows.push(lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
      }
      i--;
      blocks.push({ kind: "table", rows });
      continue;
    }
    const list = /^\s*([-*]|\d+\.)\s/.exec(line);
    if (list) {
      const ordered = /\d/.test(list[1]);
      const items: string[] = [];
      for (; i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i]); i++) items.push(lines[i].replace(/^\s*([-*]|\d+\.)\s/, ""));
      i--;
      blocks.push({ kind: ordered ? "ol" : "ul", items });
      continue;
    }
    const para = [line];
    while (i + 1 < lines.length && lines[i + 1].trim() && !/^(```|#|\s*\||\s*([-*]|\d+\.)\s)/.test(lines[i + 1])) para.push(lines[++i]);
    blocks.push({ kind: "p", text: para.join(" ") });
  }
  return blocks;
}

function render(block: Block, key: number): ReactNode {
  switch (block.kind) {
    case "h":
      return <h3 key={key} className="font-medium text-text">{inline(block.text)}</h3>;
    case "p":
      return <p key={key}>{inline(block.text)}</p>;
    case "ul":
    case "ol": {
      const List = block.kind;
      return (
        <List key={key} className={List === "ul" ? "list-disc pl-5" : "list-decimal pl-5"}>
          {block.items.map((item, i) => <li key={i}>{inline(item)}</li>)}
        </List>
      );
    }
    case "table":
      return (
        <div key={key} className="overflow-x-auto">
          <table className="w-full text-xs">
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className={r === 0 ? "border-b border-line-input font-medium text-text" : "border-b border-line"}>
                  {row.map((cell, c) => <td key={c} className="px-2 py-1 align-top">{inline(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "code":
      if (block.lang === "openui") return null;
      return <pre key={key} className="figure overflow-x-auto rounded-input bg-frame px-3 py-2 text-xs">{block.text}</pre>;
  }
}

export function Markdown({ text }: { text: string }) {
  return <div className="space-y-3 text-sm leading-[22px] text-text">{parse(text).map(render)}</div>;
}
