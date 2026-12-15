import { useState } from "react";
import { Icon } from "../../components/Icon.tsx";
import { errorText } from "../../lib/format.ts";

export function RunCallout({ onRun }: { onRun: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onRun();
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };
  return (
    <div className="rounded-card border border-line bg-frame p-6">
      <button type="button" className="btn btn-primary btn-lg w-full" onClick={run} disabled={busy}>
        <Icon name={busy ? "running" : "run"} size={18} />
        {busy ? "Starting Taxwise" : "Run Taxwise on this case"}
      </button>
      <p className="mt-3 text-sm text-hushed">About 30 seconds. You approve every action. Nothing real is filed.</p>
      {error && <p role="alert" className="mt-3 text-sm text-bad">Could not start: {error}</p>}
    </div>
  );
}
