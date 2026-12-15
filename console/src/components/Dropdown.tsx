import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "../lib/format.ts";
import { Icon } from "./Icon.tsx";

export interface Option<T extends string> {
  value: T;
  label: string;
  hint?: ReactNode;
}

interface Props<T extends string> {
  label: string;
  value: T | "";
  options: Option<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  hideLabel?: boolean;
  size?: "sm" | "md";
  className?: string;
}

export function Dropdown<T extends string>({ label, value, options, onChange, placeholder = "Choose", hideLabel, size = "md", className }: Props<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const current = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const pick = (i: number) => {
    const o = options[i];
    if (!o) return;
    onChange(o.value);
    setOpen(false);
  };

  const onKey = (e: KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      show();
      return;
    }
    if (!open) return;
    if (e.key === "Escape" || e.key === "Tab") setOpen(false);
    if (e.key === "ArrowDown") setActive((a) => Math.min(options.length - 1, a + 1));
    if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    if (e.key === "Home") setActive(0);
    if (e.key === "End") setActive(options.length - 1);
    if (e.key === "Enter" || e.key === " ") pick(active);
    if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(e.key)) e.preventDefault();
  };

  return (
    <div ref={root} className={cx("relative", className)}>
      <span id={`${id}-label`} className={hideLabel ? "sr-only" : "mb-1.5 block text-sm text-hushed"}>{label}</span>
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-activedescendant={open ? `${id}-opt-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKey}
        className={cx(
          "flex w-full items-center justify-between gap-2 rounded-input border border-line-input bg-white text-left text-text transition-colors hover:border-ink-700",
          size === "sm" ? "min-h-8 px-2.5 text-sm" : "min-h-10 px-3 text-sm",
        )}
      >
        <span id={`${id}-value`} className={cx("truncate", !current && "text-hushed")}>{current?.label ?? placeholder}</span>
        <Icon name="chevron" size={14} className={cx("text-hushed transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <ul
          ref={list}
          id={`${id}-list`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="reveal absolute z-40 mt-1 max-h-72 min-w-full overflow-y-auto rounded-card border border-line bg-page p-1 shadow-float"
        >
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${id}-opt-${i}`}
              data-index={i}
              role="option"
              aria-selected={o.value === value}
              onMouseEnter={() => setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(i)}
              className={cx("flex cursor-pointer items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-sm whitespace-nowrap", i === active ? "bg-frame text-text" : "text-text")}
            >
              <span className="min-w-0">
                <span className="block truncate">{o.label}</span>
                {o.hint && <span className="block truncate text-xs text-hushed">{o.hint}</span>}
              </span>
              {o.value === value && <Icon name="done" size={14} className="text-good" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
