import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { describeError } from '../api/errors';
import { ConfirmDialog } from '../components/ConfirmDialog';

type ToastKind = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  /** "danger" for deleting, archiving and other things that are hard to undo */
  tone?: 'danger' | 'primary';
}

export interface ReasonOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  /** shortest accepted reason */
  minLength?: number;
}

interface Toasts {
  success: (message: string) => void;
  info: (message: string) => void;
  /** Accepts an Error (shown in plain words) or a ready sentence. */
  error: (error: unknown) => void;
}

interface FeedbackContextValue {
  toast: Toasts;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  /** Asks for a written reason (logged by the API). Resolves to the text, or null if cancelled. */
  askReason: (options: ReasonOptions) => Promise<string | null>;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

const LIFETIME: Record<ToastKind, number> = { success: 4000, info: 5000, error: 8000 };
const MAX_VISIBLE = 4;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    window.clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, text: string) => {
      const id = nextId.current++;
      setToasts((list) => {
        // the same message twice in a row is shown once
        if (list.some((t) => t.kind === kind && t.text === text)) return list;
        return [...list, { id, kind, text }].slice(-MAX_VISIBLE);
      });
      timers.current.set(id, window.setTimeout(() => dismiss(id), LIFETIME[kind]));
    },
    [dismiss]
  );

  const toast = useMemo<Toasts>(
    () => ({
      success: (m) => push('success', m),
      info: (m) => push('info', m),
      error: (e) => push('error', typeof e === 'string' ? e : describeError(e))
    }),
    [push]
  );

  // Confirm dialog: one at a time, answered through a promise so call sites read top to bottom
  const [pending, setPending] = useState<{ options: ConfirmOptions; resolve: (ok: boolean) => void } | null>(null);
  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ options, resolve })),
    []
  );
  const answer = (ok: boolean) => {
    pending?.resolve(ok);
    setPending(null);
  };

  const [reasonPending, setReasonPending] = useState<{ options: ReasonOptions; resolve: (text: string | null) => void } | null>(null);
  const askReason = useCallback(
    (options: ReasonOptions) => new Promise<string | null>((resolve) => setReasonPending({ options, resolve })),
    []
  );

  // Offline notice
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  useEffect(() => {
    const live = timers.current;
    return () => live.forEach((t) => window.clearTimeout(t));
  }, []);

  const value = useMemo(() => ({ toast, confirm, askReason }), [toast, confirm, askReason]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {!online && (
        <div className="offline-bar" role="status">
          You are offline. Changes cannot be saved until you reconnect.
        </div>
      )}

      <div className="toasts" aria-label="Notifications">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`toast toast-${t.kind}`}
            role={t.kind === 'error' ? 'alert' : 'status'}
            onMouseEnter={() => window.clearTimeout(timers.current.get(t.id))}
            onMouseLeave={() => timers.current.set(t.id, window.setTimeout(() => dismiss(t.id), 2500))}
          >
            <span className="toast-icon" aria-hidden="true">
              {t.kind === 'success' ? '✓' : t.kind === 'error' ? '!' : 'i'}
            </span>
            <span className="toast-text">{t.text}</span>
            <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
              ×
            </button>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.options.title ?? ''}
        message={pending?.options.message ?? ''}
        confirmLabel={pending?.options.confirmLabel ?? 'Confirm'}
        tone={pending?.options.tone ?? 'primary'}
        onConfirm={() => answer(true)}
        onCancel={() => answer(false)}
      />
      {reasonPending && (
        <ReasonDialog
          options={reasonPending.options}
          onDone={(text) => {
            reasonPending.resolve(text);
            setReasonPending(null);
          }}
        />
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) throw new Error('useFeedback must be used inside <FeedbackProvider>');
  return ctx;
}

function ReasonDialog({ options, onDone }: { options: ReasonOptions; onDone: (text: string | null) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [text, setText] = useState('');
  const min = options.minLength ?? 5;
  const valid = text.trim().length >= min;

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onDone(null);
      }}
    >
      <form
        className="dialog-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onDone(text.trim());
        }}
      >
        <h2 id={titleId}>{options.title}</h2>
        <p className="muted">{options.message}</p>
        <textarea
          rows={3}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label="Reason"
          placeholder={`At least ${min} characters. This is recorded in the log.`}
        />
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={() => onDone(null)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={!valid}>
            {options.confirmLabel ?? 'Continue'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
