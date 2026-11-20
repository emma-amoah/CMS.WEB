import { useEffect, useId, useRef } from 'react';

interface Props {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/** A modal confirmation built on the native <dialog>: focus is trapped, Esc cancels, the page behind is inert. */
export function ConfirmDialog({ open, title, message, confirmLabel, busy = false, tone = 'primary', onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // we close it ourselves through `open`
        if (!busy) onCancel();
      }}
      onClick={(e) => {
        // a click on the dimmed backdrop lands on the <dialog> element itself
        if (e.target === ref.current && !busy) onCancel();
      }}
    >
      <div className="dialog-body">
        <h2 id={titleId}>{title}</h2>
        <p className="muted">{message}</p>
        <div className="form-actions dialog-actions">
          {/* Cancel is the default focus so a stray Enter key does not confirm */}
          <button type="button" className="btn" autoFocus disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className={tone === 'danger' ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy} onClick={onConfirm}>
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
