import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { PlanRequest } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Modal } from '../components/Modal';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDateTime, formatMoney } from '../format';
import { useAsync } from '../hooks/useAsync';

/** Fired after a request is answered, so the count in the menu is read again. */
export const PLAN_REQUESTS_CHANGED = 'overseer:plan-requests-changed';

/** Churches asking to move to another plan. */
export function PlanRequestsPage() {
  const { toast, confirm } = useFeedback();
  const requests = useAsync(() => api.get<PlanRequest[]>('/platform/plan-requests'), []);
  const [declining, setDeclining] = useState<PlanRequest | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (requests.error && !requests.data) return <ErrorBanner error={requests.error} onRetry={requests.reload} />;
  if (requests.loading && !requests.data) return <Spinner />;

  const waiting = requests.data!.filter((r) => r.status === 'Pending').reverse(); // oldest first
  const answered = requests.data!.filter((r) => r.status !== 'Pending');

  function done() {
    window.dispatchEvent(new Event(PLAN_REQUESTS_CHANGED));
    requests.reload();
  }

  async function approve(r: PlanRequest) {
    const ok = await confirm({
      title: `Move ${r.churchName} to ${r.planName}?`,
      message: [
        ...r.warnings,
        'The plan changes at once. The paid-until date stays the same, so record any payment on the church page.'
      ].join(' '),
      confirmLabel: 'Approve'
    });
    if (!ok) return;
    setBusyId(r.id);
    try {
      await api.post(`/platform/plan-requests/${r.id}/approve`);
      toast.success(`${r.churchName} is now on ${r.planName}.`);
    } catch (e) {
      toast.error(e);
    }
    setBusyId(null);
    done();
  }

  return (
    <>
      <header className="page-header">
        <h1>Plan requests</h1>
      </header>

      {waiting.length === 0 && <p className="muted">No church is waiting for a plan change.</p>}
      <div className="plan-grid">
        {waiting.map((r) => (
          <section key={r.id} className="plan-card">
            <h2 className="request-church">
              <Link to={`/platform/churches/${r.churchId}`}>{r.churchName}</Link>
            </h2>
            <p>
              {r.fromPlanName} → <strong>{r.planName}</strong>
              {r.monthlyPrice !== null && <span className="muted"> ({formatMoney(r.monthlyPrice, r.currency)} a month)</span>}
            </p>
            <p className="muted small">
              {r.requestedByName ?? 'Someone'}
              {r.requestedByEmail && `, ${r.requestedByEmail}`} · {formatDateTime(r.requestedAt)} · subscription: {r.churchStatus}
            </p>
            {r.warnings.map((w) => (
              <div key={w} className="banner banner-warning">
                {w}
              </div>
            ))}
            <div className="plan-foot">
              <button type="button" className="btn btn-small" disabled={busyId === r.id} onClick={() => setDeclining(r)}>
                Decline
              </button>
              <button type="button" className="btn btn-small btn-primary" disabled={busyId === r.id} onClick={() => void approve(r)}>
                Approve
              </button>
            </div>
          </section>
        ))}
      </div>

      {answered.length > 0 && (
        <>
          <h2 className="request-history">Earlier requests</h2>
          <ul className="request-list">
            {answered.map((r) => (
              <li key={r.id}>
                <strong>{r.churchName}</strong>: {r.fromPlanName} → {r.planName}
                <span className="muted small">
                  {' '}
                  {r.status}
                  {r.decidedAt && ` ${formatDateTime(r.decidedAt)}`}
                  {r.decisionNote && `. Reason: ${r.decisionNote}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {declining && (
        <DeclineDialog
          request={declining}
          onClose={() => setDeclining(null)}
          onDone={() => {
            setDeclining(null);
            done();
          }}
        />
      )}
    </>
  );
}

function DeclineDialog({ request, onClose, onDone }: { request: PlanRequest; onClose: () => void; onDone: () => void }) {
  const { toast } = useFeedback();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.post(`/platform/plan-requests/${request.id}/decline`, { reason: reason.trim() || null });
      toast.success('Request declined. The church has been told.');
      onDone();
    } catch (err) {
      setError(err as Error);
      setBusy(false);
    }
  }

  return (
    <Modal open title={`Decline ${request.churchName}'s request`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <p className="muted">
          The church will be told: "Your request for plan change to {request.planName} was declined."
        </p>
        <Field label="Reason (optional)" htmlFor="decline-reason" hint="The church sees this">
          <input id="decline-reason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} autoFocus />
        </Field>
        <div className="form-actions dialog-actions">
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Please wait...' : 'Decline request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
