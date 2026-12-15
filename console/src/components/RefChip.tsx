import { createContext, useContext } from "react";

export const RefContext = createContext<((ref: string) => void) | null>(null);

export function RefChip({ value }: { value: string }) {
  const open = useContext(RefContext);
  if (!open || value.startsWith("engine#")) return <span className="figure rounded-[4px] bg-frame px-1 text-xs text-hushed">{value}</span>;
  return (
    <button
      type="button"
      onClick={() => open(value)}
      title={`Show ${value} in the documents`}
      className="figure rounded-[4px] bg-info-soft px-1 text-xs text-ink-700 hover:bg-ink-100"
    >
      {value}
    </button>
  );
}
