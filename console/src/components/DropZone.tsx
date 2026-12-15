import { useId, useRef, useState, type ReactNode } from "react";
import { cx } from "../lib/format.ts";
import { Icon } from "./Icon.tsx";

interface Props {
  onFiles: (files: File[]) => void;
  title: string;
  hint: ReactNode;
  compact?: boolean;
  folder?: boolean;
  disabled?: boolean;
}

export function DropZone({ onFiles, title, hint, compact, folder = true, disabled }: Props) {
  const [over, setOver] = useState(false);
  const filesRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const take = (list: FileList | null) => {
    if (list?.length) onFiles(Array.from(list));
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) take(e.dataTransfer.files);
      }}
      className={cx("rounded-card border border-dashed text-center transition-colors", compact ? "px-4 py-5" : "px-6 py-10", over ? "border-ink-700 bg-info-soft" : "border-line-input bg-frame")}
    >
      <Icon name="upload" size={compact ? 20 : 28} className="mx-auto text-hushed" />
      <p id={id} className={cx("mt-3 text-text", compact ? "text-sm" : "text-base")}>{title}</p>
      <p className="mt-1 text-sm text-hushed">{hint}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn" disabled={disabled} onClick={() => filesRef.current?.click()} aria-describedby={id}>
          Choose files
        </button>
        {folder && (
          <button type="button" className="btn" disabled={disabled} onClick={() => folderRef.current?.click()}>
            Choose a folder
          </button>
        )}
      </div>
      <input ref={filesRef} type="file" multiple accept=".json,.txt,.csv" className="sr-only" tabIndex={-1} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      {folder && (
        <input
          ref={(el) => {
            folderRef.current = el;
            el?.setAttribute("webkitdirectory", "");
          }}
          type="file"
          multiple
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => { take(e.target.files); e.target.value = ""; }}
        />
      )}
    </div>
  );
}
