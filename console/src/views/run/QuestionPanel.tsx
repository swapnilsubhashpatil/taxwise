import { useState } from "react";
import { Badge } from "../../components/Badge.tsx";
import type { UiPending } from "../../lib/api.ts";
import { errorText } from "../../lib/format.ts";
import { DecisionFrame } from "./DecisionFrame.tsx";

const RECOMMENDED = " (Recommended)";

export function QuestionPanel({ pending, onAnswer }: { pending: UiPending; onAnswer: (content: string) => Promise<void> }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const question = typeof pending.args.question === "string" ? pending.args.question : "Taxwise has a question.";
  const options = Array.isArray(pending.args.options) ? pending.args.options.filter((o): o is string => typeof o === "string") : [];
  const inputId = `answer-${pending.toolCallId}`;

  const send = async (content: string) => {
    if (!content.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await onAnswer(content.trim());
    } catch (e) {
      setError(errorText(e));
      setBusy(false);
    }
  };

  return (
    <DecisionFrame title={question}>
      <p className="text-sm text-hushed">Your answer decides the plan. Taxwise continues as soon as you choose.</p>
      {options.length > 0 && (
        <div className="flex flex-col gap-2">
          {options.map((option) => (
            <button key={option} type="button" disabled={busy} onClick={() => send(option)} className="btn h-auto min-h-11 justify-between py-2 text-left whitespace-normal">
              {option.replace(RECOMMENDED, "")}
              {option.endsWith(RECOMMENDED) && <Badge tone="info">Recommended</Badge>}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
      >
        <label htmlFor={inputId} className="sr-only">Other answer</label>
        <input id={inputId} value={text} onChange={(e) => setText(e.target.value)} placeholder="Other answer" className="field min-w-0 flex-1 text-sm" />
        <button type="submit" className="btn" disabled={busy || !text.trim()}>Send</button>
      </form>
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </DecisionFrame>
  );
}
