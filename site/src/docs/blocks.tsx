import type { ReactNode } from "react";
import { CopyButton } from "../components/CommandBar";
import { Link } from "../router";

export const H2 = ({ children }: { children: ReactNode }) => <h2 className="headline-s mt-16 mb-6 text-ink first:mt-0">{children}</h2>;

export const P = ({ children }: { children: ReactNode }) => <p className="my-4 leading-[26px] text-ink/80">{children}</p>;

export const Code = ({ children }: { children: ReactNode }) => <code className="num rounded bg-frame px-1 py-0.5 text-[0.875em] text-ink">{children}</code>;

export const Pre = ({ children, label = "Commands" }: { children: string; label?: string }) => (
  <figure className="my-6 overflow-hidden rounded-xl border border-line bg-frame">
    <div className="flex items-center justify-between border-b border-line pl-4">
      <figcaption className="text-xs text-hushed">{label}</figcaption>
      <CopyButton text={children} />
    </div>
    <pre className="num overflow-x-auto p-4 text-[13px] leading-[19px] text-ink">
      <code>{children}</code>
    </pre>
  </figure>
);

const linkClass = "text-ink underline decoration-ink/30 decoration-1 underline-offset-[3px] transition-colors duration-300 hover:decoration-ink";

export const A = ({ to, children }: { to: string; children: ReactNode }) =>
  to.startsWith("http") ? (
    <a href={to} target="_blank" rel="noreferrer" className={linkClass}>
      {children}
    </a>
  ) : (
    <Link to={to} className={linkClass}>
      {children}
    </Link>
  );

export const Steps = ({ items }: { items: ReactNode[] }) => (
  <ol className="my-6 space-y-3">
    {items.map((item, i) => (
      <li key={i} className="grid grid-cols-[28px_1fr] gap-3 leading-[26px] text-ink/80">
        <span className="num mt-0.5 inline-flex size-6 items-center justify-center rounded bg-frame text-xs text-ink">{i + 1}</span>
        <span>{item}</span>
      </li>
    ))}
  </ol>
);

export const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="my-4 list-disc space-y-2 pl-5 leading-[26px] text-ink/80 marker:text-ink/30">
    {items.map((item, i) => (
      <li key={i} className="pl-1">
        {item}
      </li>
    ))}
  </ul>
);

export const Table = ({ head, rows, numeric = [] }: { head: string[]; rows: ReactNode[][]; numeric?: number[] }) => (
  <div className="my-6 overflow-x-auto">
    <table className="w-full min-w-[32rem] text-left text-sm">
      <thead>
        <tr className="border-b border-line text-xs text-hushed">
          {head.map((cell, j) => (
            <th key={cell} scope="col" className={`py-2.5 pr-4 font-normal last:pr-0 ${numeric.includes(j) ? "text-right" : ""}`}>
              {cell}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line border-b border-line">
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map((cell, j) => (
              <td key={j} className={`py-3 pr-4 align-top leading-5 text-ink/80 last:pr-0 ${numeric.includes(j) ? "num text-right whitespace-nowrap text-ink" : ""}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const Note = ({ children }: { children: ReactNode }) => <div className="my-6 rounded-xl border border-line bg-frame px-5 py-4 leading-[26px] text-ink">{children}</div>;

export const Figure = ({ children, caption }: { children: ReactNode; caption: string }) => (
  <figure className="my-8">
    <div className="overflow-hidden rounded-xl bg-frame p-4 md:p-6">{children}</div>
    <figcaption className="mt-3 text-sm text-hushed">{caption}</figcaption>
  </figure>
);
