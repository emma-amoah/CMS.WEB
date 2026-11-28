import { useRef, useState } from 'react';
import { api } from '../api/client';
import type { GiftClaim, StatementLine, StatementMatch, StatementPreview } from '../api/types';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDate, formatMoney } from '../format';
import { ErrorBanner } from './Feedback';

const MAX_BYTES = 5 * 1024 * 1024;

const LEVEL: Record<StatementMatch['level'], { label: string; badge: string }> = {
  TransactionId: { label: 'Same transaction ID', badge: 'badge-active' },
  Phone: { label: 'Same phone and amount', badge: 'badge-active' },
  Possible: { label: 'Check this one', badge: 'badge-visitor' }
};

/** Safe to confirm together: the ID or the sender's phone agrees, and the amount is the same. */
function isStrong(m: StatementMatch): boolean {
  return !m.amountDiffers && (m.level === 'TransactionId' || m.level === 'Phone');
}

function LineSummary({ line }: { line: StatementLine }) {
  return (
    <div className="small muted">
      {formatDate(line.at)} · {line.fromName}
      {line.isInteroperability ? ' (other network)' : ''} · {line.fromNumber} · {line.transactionId}
      {line.note ? ` · "${line.note}"` : ''}
    </div>
  );
}

/**
 * Upload the emailed MTN statement (PDF). The server reads it and suggests which pending gifts each payment covers.
 * Nothing is saved from the statement itself; confirming a gift is the same action as on the list below.
 */
export function StatementImport({ onConfirmed }: { onConfirmed: () => void }) {
  const { toast, confirm } = useFeedback();
  const fileInput = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<StatementPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  async function read(file: File | undefined) {
    if (!file) return;
    setError(null);
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setError(new Error('Choose the PDF statement from MTN.'));
    if (file.size > MAX_BYTES) return setError(new Error('The statement must be 5 MB or smaller.'));

    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      setPreview(await api.upload<StatementPreview>('/giving/claims/statement', form));
    } catch (e) {
      setPreview(null);
      setError(e as Error);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function confirmOne(claim: GiftClaim): Promise<boolean> {
    try {
      await api.post(`/giving/claims/${claim.id}/confirm`, { rowVersion: claim.rowVersion });
      setPreview((p) => (p ? { ...p, matches: p.matches.filter((m) => m.claim.id !== claim.id) } : p));
      return true;
    } catch (e) {
      toast.error(e as Error);
      return false;
    }
  }

  async function confirmMatch(m: StatementMatch) {
    setBusy(true);
    if (await confirmOne(m.claim)) {
      toast.success('Gift confirmed.');
      onConfirmed();
    }
    setBusy(false);
  }

  async function confirmStrong() {
    if (!preview) return;
    const strong = preview.matches.filter(isStrong);
    const total = strong.reduce((sum, m) => sum + m.claim.amount, 0);
    const ok = await confirm({
      title: `Confirm ${strong.length} gift${strong.length === 1 ? '' : 's'}?`,
      message: `${formatMoney(total, 'GHS')} in total. Each one has the same amount and either the same transaction ID or the same sender phone.`,
      confirmLabel: 'Confirm all'
    });
    if (!ok) return;

    setBusy(true);
    let done = 0;
    for (const m of strong) if (await confirmOne(m.claim)) done++;
    setBusy(false);
    if (done > 0) toast.success(`${done} gift${done === 1 ? '' : 's'} confirmed.`);
    onConfirmed();
  }

  const strongCount = preview?.matches.filter(isStrong).length ?? 0;

  return (
    <details className="card">
      <summary>Check against a statement</summary>
      <div className="form">
        <p className="small muted">
          Upload the "Mobile Money Transaction History" PDF that MTN emails you. The app suggests which pending gifts each payment covers. The statement is not
          saved, and nothing is confirmed until you say so.
        </p>
        <ErrorBanner error={error} />
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,.pdf"
          aria-label="Statement PDF"
          disabled={busy}
          onChange={(e) => void read(e.target.files?.[0])}
        />
        {busy && !preview && <p className="small muted">Reading the statement...</p>}

        {preview && (
          <div className="statement-result">
            <p>
              {preview.incomingCount} payment{preview.incomingCount === 1 ? '' : 's'} into {preview.walletNumber}. {preview.matches.length} pending gift
              {preview.matches.length === 1 ? '' : 's'} matched.
            </p>

            {preview.matches.length > 0 && (
              <>
                <div className="give-row">
                  <h3>Matched</h3>
                  {strongCount > 0 && (
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={confirmStrong}>
                      Confirm {strongCount} sure match{strongCount === 1 ? '' : 'es'}
                    </button>
                  )}
                </div>
                <ul className="give-list">
                  {preview.matches.map((m) => (
                    <li key={m.claim.id} className="card">
                      <div className="give-row">
                        <strong>{m.claim.memberName}</strong>
                        <strong>{formatMoney(m.claim.amount, 'GHS')}</strong>
                      </div>
                      <div className="small muted">
                        Reported: {m.claim.givingTypeName} · {m.claim.transactionId}
                      </div>
                      <LineSummary line={m.line} />
                      <div className="give-row">
                        <span>
                          <span className={`badge ${LEVEL[m.level].badge}`}>{LEVEL[m.level].label}</span>
                          {m.amountDiffers && (
                            <span className="small field-error" style={{ marginLeft: '0.5rem' }}>
                              Statement amount is {formatMoney(m.line.amount, 'GHS')}
                            </span>
                          )}
                        </span>
                        <button type="button" className="btn" disabled={busy} onClick={() => confirmMatch(m)}>
                          Confirm
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {preview.pendingWithoutPayment.length > 0 && (
              <>
                <h3>No payment found</h3>
                <p className="small muted">Reported by members but not on this statement. Check the dates covered, or ask the member.</p>
                <ul className="give-list">
                  {preview.pendingWithoutPayment.map((c) => (
                    <li key={c.id} className="card">
                      <div className="give-row">
                        <strong>{c.memberName}</strong>
                        <strong>{formatMoney(c.amount, 'GHS')}</strong>
                      </div>
                      <div className="small muted">
                        {c.givingTypeName} · {formatDate(c.sentOn)} · {c.transactionId}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {preview.unclaimedLines.length > 0 && (
              <>
                <h3>Money in that nobody reported</h3>
                <p className="small muted">These payments match no pending gift. They may be gifts members did not report, or not gifts at all.</p>
                <ul className="give-list">
                  {preview.unclaimedLines.map((l) => (
                    <li key={`${l.transactionId}-${l.at}`} className="card">
                      <div className="give-row">
                        <strong>{l.fromName}</strong>
                        <strong>{formatMoney(l.amount, 'GHS')}</strong>
                      </div>
                      <LineSummary line={l} />
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
