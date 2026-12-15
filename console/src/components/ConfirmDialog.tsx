import { useRef, type ReactNode } from "react";

interface Props {
  trigger: ReactNode;
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => void;
  disabled?: boolean;
}

export function ConfirmDialog({ trigger, title, body, confirm, onConfirm, disabled }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn" disabled={disabled} onClick={() => ref.current?.showModal()}>
        {trigger}
      </button>
      <dialog ref={ref} aria-labelledby="confirm-title" className="m-auto w-[min(440px,calc(100vw-32px))] rounded-panel border border-line bg-page p-6 text-text shadow-float backdrop:bg-black/30">
        <h2 id="confirm-title" className="text-xl leading-7">{title}</h2>
        <p className="mt-2 text-sm text-hushed">{body}</p>
        <form method="dialog" className="mt-6 flex justify-end gap-3">
          <button className="btn" value="cancel">Cancel</button>
          <button className="btn btn-dark" value="ok" onClick={onConfirm}>{confirm}</button>
        </form>
      </dialog>
    </>
  );
}
