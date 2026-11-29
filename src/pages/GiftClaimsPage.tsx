import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { GIFT_CLAIM_STATUSES, type GiftClaim, type GiftClaimStatus, type MomoAccount, type Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { StatementImport } from '../components/StatementImport';
import { useAsync } from '../hooks/useAsync';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDate, formatMoney } from '../format';

const BADGE: Record<GiftClaimStatus, string> = { Pending: 'badge-visitor', Confirmed: 'badge-active', Rejected: 'badge-error' };

export function GiftStatusBadge({ status }: { status: GiftClaimStatus }) {
  return <span className={`badge ${BADGE[status]}`}>{status}</span>;
}

/** The church's mobile money number, shown to members on the Give page. */
function MomoNumberCard() {
  const { toast } = useFeedback();
  const account = useAsync(() => api.get<MomoAccount>('/giving/momo-account'), []);
  const [number, setNumber] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [sms, setSms] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  const shownNumber = number ?? account.data?.number ?? '';
  const shownName = name ?? account.data?.accountName ?? '';
  const shownSms = sms ?? account.data?.smsOnReview ?? false;

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.put('/giving/momo-account', { number: shownNumber.trim(), accountName: shownName.trim() || null, smsOnReview: shownSms });
      toast.success('Saved.');
      setNumber(null);
      setName(null);
      setSms(null);
      account.reload();
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="card">
      <summary>Church mobile money number</summary>
      <form className="form" onSubmit={save} noValidate>
        <ErrorBanner error={error} />
        <Field label="Number" htmlFor="momoNumber" required errors={fieldErrors.number} hint="Members see this on the Give page.">
          <input id="momoNumber" inputMode="tel" value={shownNumber} onChange={(e) => setNumber(e.target.value)} />
        </Field>
        <Field label="Account name" htmlFor="momoName" errors={fieldErrors.accountName}>
          <input id="momoName" value={shownName} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <label className="check-row">
          <input type="checkbox" checked={shownSms} onChange={(e) => setSms(e.target.checked)} /> Text members when their gift is confirmed or rejected
        </label>
        <p className="small muted">Uses your church's text messages and sender ID, and counts toward your monthly limit.</p>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </details>
  );
}

/** Admin and Treasurer: match each reported gift with the wallet SMS or statement, then confirm or reject it. */
export function GiftClaimsPage() {
  const { toast, askReason, confirm } = useFeedback();
  const [status, setStatus] = useState<GiftClaimStatus>('Pending');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState<string | null>(null);
  const { data, error, loading, reload } = useAsync(() => api.get<Paged<GiftClaim>>('/giving/claims', { status, page, pageSize: 20 }), [status, page]);

  async function confirmGift(g: GiftClaim) {
    const ok = await confirm({
      title: 'Confirm this gift?',
      message: `${g.memberName} · ${formatMoney(g.amount, 'GHS')} · ${g.transactionId}. It becomes a giving record.`,
      confirmLabel: 'Confirm gift'
    });
    if (!ok) return;
    await run(g, () => api.post(`/giving/claims/${g.id}/confirm`, { rowVersion: g.rowVersion }), 'Gift confirmed.');
  }

  async function rejectGift(g: GiftClaim) {
    const reason = await askReason({
      title: 'Reject this gift?',
      message: `${g.memberName} · ${formatMoney(g.amount, 'GHS')}. The member sees your reason.`,
      confirmLabel: 'Reject gift'
    });
    if (reason === null) return;
    await run(g, () => api.post(`/giving/claims/${g.id}/reject`, { rowVersion: g.rowVersion, reason }), 'Gift rejected.');
  }

  async function run(g: GiftClaim, action: () => Promise<unknown>, done: string) {
    setBusy(g.id);
    try {
      await action();
      toast.success(done);
      reload();
    } catch (e) {
      toast.error(e as Error);
      reload();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/giving" className="small">
            ← Giving
          </Link>
          <h1>Mobile money gifts</h1>
          <p className="muted">Match each one with the wallet SMS, then confirm.</p>
        </div>
      </header>

      <MomoNumberCard />
      <StatementImport onConfirmed={reload} />

      <div className="toolbar" role="tablist" aria-label="Status">
        {GIFT_CLAIM_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            className={`btn${status === s ? ' btn-primary' : ''}`}
            onClick={() => {
              setStatus(s);
              setPage(1);
            }}
          >
            {s}
          </button>
        ))}
      </div>

      <ErrorBanner error={error} onRetry={reload} />

      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <>
            {data.items.length === 0 ? (
              <p className="empty">{status === 'Pending' ? 'Nothing waiting. New gifts members report will appear here.' : `No ${status.toLowerCase()} gifts.`}</p>
            ) : (
              <ul className="give-list">
                {data.items.map((g) => (
                  <li key={g.id} className="card">
                    <div className="give-row">
                      <strong>{g.memberName}</strong>
                      <strong>{formatMoney(g.amount, 'GHS')}</strong>
                    </div>
                    <div className="small muted">
                      {g.givingTypeName}
                      {g.network ? ` · ${g.network}` : ''}
                      {g.memberPhone ? ` · ${g.memberPhone}` : ''} · {formatDate(g.sentOn)}
                    </div>
                    <div className="give-txn">{g.transactionId}</div>
                    {g.note && <div className="small muted">{g.note}</div>}
                    {g.status === 'Pending' ? (
                      <div className="give-actions">
                        <button type="button" className="btn" disabled={busy === g.id} onClick={() => rejectGift(g)}>
                          Reject
                        </button>
                        <button type="button" className="btn btn-primary" disabled={busy === g.id} onClick={() => confirmGift(g)}>
                          Confirm
                        </button>
                      </div>
                    ) : (
                      <div className="give-row small muted">
                        <GiftStatusBadge status={g.status} />
                        {g.status === 'Rejected' && g.rejectReason && <span>{g.rejectReason}</span>}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}
