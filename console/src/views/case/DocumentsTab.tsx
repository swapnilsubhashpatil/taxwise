import { useState } from "react";
import { ConfirmDialog } from "../../components/ConfirmDialog.tsx";
import { DropZone } from "../../components/DropZone.tsx";
import { Icon } from "../../components/Icon.tsx";
import { Message } from "../../components/Message.tsx";
import { api, type CaseDetail } from "../../lib/api.ts";
import { errorText, formatDate, formatTime } from "../../lib/format.ts";
import { readPicked } from "../../lib/files.ts";
import { resolveRef } from "../../lib/refs.ts";
import { SourceViewer } from "./SourceViewer.tsx";

interface Props {
  detail: CaseDetail;
  focusRef: string | null;
  onOpenRef: (ref: string) => void;
  onChanged: () => void;
}

export function DocumentsTab({ detail, focusRef, onOpenRef, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: "good" | "bad"; text: string } | null>(null);
  const editable = detail.source === "uploaded";

  const guard = async (work: () => Promise<string>) => {
    setBusy(true);
    setNote(null);
    try {
      setNote({ tone: "good", text: await work() });
      onChanged();
    } catch (e) {
      setNote({ tone: "bad", text: errorText(e) });
    } finally {
      setBusy(false);
    }
  };

  const add = (picked: File[]) =>
    guard(async () => {
      const { files, skipped } = await readPicked(picked);
      if (!files.length) throw new Error(skipped.length ? `Skipped ${skipped.join(", ")}` : "No documents to add");
      const r = await api.putFiles(detail.caseId, files);
      const saved = r.files.map((f) => `${f.originalName} as ${f.name}`).join(", ");
      return `Saved ${saved}.${r.unknown.length ? ` Not recognised: ${r.unknown.join(", ")}.` : ""} Any plan made before this change is now stale, and the portal will refuse its actions until Taxwise decides again.`;
    });

  const remove = (name: string) => guard(async () => {
    await api.removeFile(detail.caseId, name);
    return `Removed ${name}.`;
  });

  return (
    <div className="space-y-8">
      <SourceViewer files={detail.files} focus={focusRef ? resolveRef(focusRef, detail.files) : null} onPick={onOpenRef} />

      <section aria-labelledby="manage-title" className="space-y-4">
        <h3 id="manage-title" className="text-lg leading-6">Manage documents</h3>
        {editable ? (
          <>
            <ul className="divide-y divide-line rounded-card border border-line">
              {detail.documents.map((d) => (
                <li key={d.name} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                  <Icon name="files" size={16} className="text-hushed" />
                  <span className="min-w-0 flex-1">
                    <span className="figure block text-text">{d.name}</span>
                    <span className="block text-xs text-hushed">
                      {d.originalName !== d.name && <>From {d.originalName}. </>}
                      {d.addedAt && <>Added {formatDate(d.addedAt)} {formatTime(d.addedAt)}. </>}
                      {d.replaced > 0 && <>Replaced {d.replaced} {d.replaced === 1 ? "time" : "times"}. </>}
                      {d.sha256 && <span className="figure">sha256 {d.sha256.slice(0, 12)}</span>}
                    </span>
                  </span>
                  <button type="button" className="btn min-h-8 px-3 text-sm" disabled={busy} onClick={() => void remove(d.name)}>
                    <Icon name="remove" size={14} />
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <DropZone compact folder={false} disabled={busy} onFiles={(f) => void add(f)} title="Add or replace a document" hint="A file of a type the case already has replaces it, for example an updated Form 26AS." />
          </>
        ) : (
          <Message icon="blocked">This is a built-in sample, so its documents are read-only. Add your own copy with New case to change them.</Message>
        )}
        {note && <Message icon={note.tone === "good" ? "done" : "alert"} tone={note.tone === "good" ? "text-good" : "text-bad"}>{note.text}</Message>}
        {editable && (
          <div className="border-t border-line pt-4">
            <ConfirmDialog
              trigger={<><Icon name="remove" size={14} />Delete this case</>}
              title={`Delete ${detail.caseId}?`}
              body="This removes the case and its documents from the desk. Actions already recorded on the mock portal stay in the audit ledger."
              confirm="Delete the case"
              disabled={busy}
              onConfirm={() =>
                void api
                  .deleteCase(detail.caseId)
                  .then(() => {
                    location.hash = "#/cases";
                  })
                  .catch((e: unknown) => setNote({ tone: "bad", text: errorText(e) }))
              }
            />
          </div>
        )}
      </section>
    </div>
  );
}
