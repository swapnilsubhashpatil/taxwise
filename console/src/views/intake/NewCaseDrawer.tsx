import { useEffect, useRef, useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import { DropZone } from "../../components/DropZone.tsx";
import { Dropdown } from "../../components/Dropdown.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type DocKind, type IntakePreview, type LibraryCase, type UploadFile } from "../../lib/api.ts";
import { cx, errorText } from "../../lib/format.ts";
import { readPicked } from "../../lib/files.ts";
import { caseHref } from "../../state/useRoute.ts";
import { IntakeCheck } from "./IntakeCheck.tsx";

type Tab = "upload" | "spec" | "library";

const KINDS: { kind: DocKind; label: string }[] = [
  { kind: "itr", label: "Return, filed or draft (ITR JSON)" },
  { kind: "form26as", label: "Form 26AS" },
  { kind: "form16", label: "Form 16" },
  { kind: "intimation", label: "Notice u/s 143(1)" },
  { kind: "ais", label: "AIS" },
  { kind: "nudge", label: "Message from the department" },
  { kind: "answers", label: "Answers to questions" },
];

const kb = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);

function UploadTab({ onSaved, initial }: { onSaved: (id: string) => void; initial: UploadFile[] }) {
  const [files, setFiles] = useState<UploadFile[]>(initial);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [preview, setPreview] = useState<IntakePreview | null>(null);
  const [caseId, setCaseId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!files.length) {
      setPreview(null);
      return;
    }
    let live = true;
    setBusy(true);
    setError(null);
    api
      .preview(files)
      .then((p) => {
        if (!live) return;
        setPreview(p);
        setCaseId(p.caseId);
      })
      .catch((e: unknown) => live && setError(errorText(e)))
      .finally(() => live && setBusy(false));
    return () => {
      live = false;
    };
  }, [files]);

  const add = async (picked: File[]) => {
    const r = await readPicked(picked);
    setSkipped(r.skipped);
    setFiles((old) => [...old.filter((o) => !r.files.some((n) => n.name === o.name)), ...r.files]);
  };

  const setKind = (name: string, kind: DocKind) => setFiles((old) => old.map((f) => (f.name === name ? { ...f, kind } : f)));
  const drop = (name: string) => setFiles((old) => old.filter((f) => f.name !== name));

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await api.createCase({ caseId: caseId.trim() || undefined, files });
      onSaved(r.caseId);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <DropZone
        onFiles={(f) => void add(f)}
        compact={files.length > 0}
        title={files.length ? "Add more documents" : "Drop the taxpayer’s documents here"}
        hint="Filed ITR JSON, Form 26AS, Form 16, the 143(1) notice, AIS, a nudge. Any file names; Taxwise reads what is inside."
      />
      {skipped.length > 0 && <Message icon="alert" tone="text-accent">Skipped: {skipped.join(", ")}.</Message>}

      {files.length > 0 && (
        <section aria-labelledby="docs-title" className="space-y-3">
          <h3 id="docs-title" className="text-base">Documents <span className="text-hushed">{files.length}</span></h3>
          <ul className="divide-y divide-line rounded-card border border-line">
            {files.map((f) => {
              const placed = preview?.files.find((p) => p.originalName === f.name);
              const unknown = preview?.unknown.includes(f.name);
              const duplicate = preview?.duplicates.includes(f.name);
              return (
                <li key={f.name} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <Icon name={unknown || duplicate ? "alert" : placed ? "done" : "files"} size={16} className={unknown || duplicate ? "text-accent" : placed ? "text-good" : "text-hushed"} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-text">{f.name}</span>
                    <span className="block text-xs text-hushed">
                      {placed && <>{placed.label}, saved as <span className="figure">{placed.name}</span>, {kb(placed.bytes)}</>}
                      {unknown && "Not recognised. Pick what it is."}
                      {duplicate && "A second copy of the same document. Only the first is kept."}
                      {!preview && busy && "Reading"}
                    </span>
                  </span>
                  {(unknown || f.kind) && (
                    <Dropdown
                      label={`Document type for ${f.name}`}
                      hideLabel
                      size="sm"
                      className="w-[210px]"
                      value={f.kind ?? ""}
                      placeholder="Pick a type"
                      onChange={(k) => setKind(f.name, k)}
                      options={KINDS.map((k) => ({ value: k.kind, label: k.label }))}
                    />
                  )}
                  <button type="button" className="btn min-h-8 px-2" onClick={() => drop(f.name)} aria-label={`Remove ${f.name}`}>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {preview && <IntakeCheck check={preview.check} />}
      {error && <Message icon="alert" tone="text-bad">{error}</Message>}

      {preview && (
        <SaveRow caseId={caseId} onCaseId={setCaseId} busy={busy} onSave={save} disabled={!preview.files.length} />
      )}
    </div>
  );
}

function SaveRow({ caseId, onCaseId, busy, onSave, disabled }: { caseId: string; onCaseId: (v: string) => void; busy: boolean; onSave: () => void; disabled?: boolean }) {
  return (
    <div className="flex flex-wrap items-end gap-3 border-t border-line pt-5">
      <label className="min-w-[220px] flex-1 text-sm text-hushed">
        Case name
        <input className="field figure mt-1.5 text-sm text-text" value={caseId} onChange={(e) => onCaseId(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} maxLength={64} />
      </label>
      <button type="button" className="btn btn-primary btn-lg" disabled={busy || disabled || !caseId} onClick={onSave}>
        {busy ? <Icon name="running" /> : <Icon name="add" />}
        Save case
      </button>
    </div>
  );
}

function SpecTab({ onSaved }: { onSaved: (id: string) => void }) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<IntakePreview | null>(null);
  const [caseId, setCaseId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const files = (): UploadFile[] => [{ name: "spec.json", text, kind: "spec" }];

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      const p = await api.preview(files());
      setPreview(p);
      setCaseId(p.caseId);
    } catch (e) {
      setPreview(null);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      onSaved((await api.createCase({ caseId, files: files() })).caseId);
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-hushed">
        Paste a case spec, the short JSON format from the test rubric. Taxwise generates the return, 26AS, Form 16, AIS and the notice from it, exactly as <code className="figure">npm run make-case</code> does.
      </p>
      <label className="block text-sm text-hushed">
        Case spec
        <textarea
          className="field figure mt-1.5 h-56 resize-y text-xs text-text"
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            setPreview(null);
          }}
          placeholder={'{\n  "caseId": "my-case",\n  "asOf": "2026-12-15",\n  "pan": "ABCPK1234F",\n  ...\n}'}
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" disabled={busy || !text.trim()} onClick={() => void check()}>
          {busy && !preview ? <Icon name="running" /> : <Icon name="numbers" />}
          Check the spec
        </button>
        <label className="btn cursor-pointer">
          Load a spec file
          <input type="file" accept=".json" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setText(await f.text()); e.target.value = ""; }} />
        </label>
      </div>
      {error && <Message icon="alert" tone="text-bad">{error}</Message>}
      {preview && (
        <>
          <p className="text-sm text-hushed">Generates {preview.files.map((f) => f.name).join(", ")}.</p>
          <IntakeCheck check={preview.check} />
          <SaveRow caseId={caseId} onCaseId={setCaseId} busy={busy} onSave={() => void save()} />
        </>
      )}
    </div>
  );
}

function LibraryTab({ onSaved }: { onSaved: (id: string) => void }) {
  const [items, setItems] = useState<LibraryCase[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.library().then(setItems).catch((e: unknown) => setError(errorText(e)));
  }, []);
  const take = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      onSaved((await api.importCase(id)).caseId);
    } catch (e) {
      setError(errorText(e));
      setBusy(null);
    }
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-hushed">The official test cases, with hand-worked answers. Copy one onto the desk to run it; the original stays untouched.</p>
      {error && <Message icon="alert" tone="text-bad">{error}</Message>}
      {!items && !error && <Message icon="running">Loading the library.</Message>}
      {items && (
        <ul className="divide-y divide-line rounded-card border border-line">
          {items.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-text">{c.what ?? c.id}</span>
                  <Badge tone={c.kind === "hard" ? "accent" : "neutral"}>{c.kind === "hard" ? "Hard case" : "Normal case"}</Badge>
                </span>
                <span className="figure block text-xs text-hushed">{c.id}{c.name ? `, ${c.name}` : ""}</span>
              </span>
              <button type="button" className="btn min-h-8 px-3 text-sm" disabled={busy !== null} onClick={() => void take(c.id)}>
                {busy === c.id ? <Icon name="running" size={14} /> : <Icon name="add" size={14} />}
                {c.onDesk ? "Add another copy" : "Add to desk"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const TABS: { id: Tab; label: string; icon: "upload" | "numbers" | "library" }[] = [
  { id: "upload", label: "Upload documents", icon: "upload" },
  { id: "spec", label: "From a spec", icon: "numbers" },
  { id: "library", label: "From the library", icon: "library" },
];

export function NewCaseDrawer({ open, initial, onClose, onCreated }: { open: boolean; initial: UploadFile[]; onClose: () => void; onCreated: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<Tab>("upload");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setRound((r) => r + 1);
      setTab("upload");
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  const saved = (id: string) => {
    onCreated();
    onClose();
    location.hash = caseHref(id);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="new-case-title"
      onClose={onClose}
      className="m-0 ml-auto h-dvh max-h-dvh w-[min(680px,100vw)] max-w-none overflow-y-auto border-l border-line bg-page p-0 text-text shadow-float backdrop:bg-black/30"
    >
      <div className="sticky top-0 z-10 border-b border-line bg-page px-6 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="new-case-title" className="text-2xl leading-8">New case</h2>
            <p className="mt-1 text-sm text-hushed">Add a taxpayer’s notice and documents. Nothing is sent to the model until you run Taxwise.</p>
          </div>
          <button type="button" className="btn min-h-9 px-2" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div role="tablist" aria-label="How to add the case" className="mt-4 flex gap-5 overflow-x-auto overflow-y-hidden">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={cx("-mb-px flex items-center gap-1.5 border-b py-2.5 text-sm whitespace-nowrap", tab === t.id ? "border-text text-text" : "border-transparent text-hushed hover:text-text")}
            >
              <Icon name={t.icon} size={14} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div key={round} role="tabpanel" className="px-6 py-6">
        {open && tab === "upload" && <UploadTab onSaved={saved} initial={initial} />}
        {open && tab === "spec" && <SpecTab onSaved={saved} />}
        {open && tab === "library" && <LibraryTab onSaved={saved} />}
      </div>
    </dialog>
  );
}
