import { useState } from "react";
import { Icon } from "../icons";
import { Button } from "./Button";

const COPY_LABEL = { idle: "Copy", copied: "Copied", failed: "Select and copy" };

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [state, setState] = useState<keyof typeof COPY_LABEL>("idle");
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setState("copied"),
      () => setState("failed"),
    );
  return (
    <button type="button" onClick={copy} className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-3 text-sm text-hushed transition-colors duration-300 ease-standard hover:text-ink ${className}`}>
      <Icon name={state === "copied" ? "check" : "copy"} size={14} />
      <span aria-live="polite">{COPY_LABEL[state]}</span>
    </button>
  );
}

export function CommandBar({ command, cta, to, className = "" }: { command: string; cta: string; to: string; className?: string }) {
  return (
    <div className={`flex w-full flex-col gap-2 sm:h-[62px] sm:max-w-[450px] sm:flex-row sm:gap-0 sm:rounded-xl sm:border sm:border-line sm:bg-ink/[.024] sm:p-1 ${className}`}>
      <div className="flex h-[52px] min-w-0 flex-1 items-center justify-between rounded-[10px] border border-line bg-ink/[.024] pr-1 pl-5 sm:h-auto sm:border-0 sm:bg-transparent">
        <code className="num truncate text-[15px] text-ink">
          <span className="text-hushed select-none">$ </span>
          {command}
        </code>
        <CopyButton text={command} />
      </div>
      <Button to={to} size="lg">
        {cta}
      </Button>
    </div>
  );
}
