import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { GIFT_NETWORKS, type GiftClaim, type MomoAccount, type Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { useFeedback } from '../feedback/FeedbackProvider';
import { formatDate, formatMoney, isoDate, nullIfEmpty } from '../format';
import { GiftStatusBadge } from './GiftClaimsPage';

/** International digits (233241234567) shown the way people dial it (024 123 4567). */
export function displayMomoNumber(n: string | null): string {
  if (!n) return '';
  const local = n.startsWith('233') ? `0${n.slice(3)}` : n;
  return local.length === 10 ? `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}` : local;
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const { toast } = useFeedback();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('Copied.');
    } catch {
      toast.info(`Copy it by hand: ${value}`);
    }
  }
  return (
    <button type="button" className="btn" onClick={copy} aria-label={label}>
      Copy
    </button>
  );
}

/** Where to send the money, plus the member's own gifts and whether the treasurer has confirmed them. */
export function GivePage() {
  const [page, setPage] = useState(1);
  const account = useAsync(() => api.get<MomoAccount>('/giving/momo-account'), []);
  const mine = useAsync(() => api.get<Paged<GiftClaim>>('/giving/claims/mine', { page, pageSize: 10 }), [page]);
  const a = account.data;

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Give</h1>
          <p className="muted">Send by mobile money, then tell us you sent it.</p>
        </div>
      </header>

      <ErrorBanner error={account.error} onRetry={account.reload} />

      {account.loading && !a ? (
        <Spinner />
      ) : (
        a && (
          <section className="card form narrow-form">
            {a.number ? (
              <>
                <div className="small muted">Send to</div>
                <div className="give-row">
                  <div>
                    <div className="give-number">{displayMomoNumber(a.number)}</div>
                    {a.accountName && <div className="small muted">{a.accountName}</div>}
                  </div>
                  <CopyButton value={a.number.startsWith('233') ? `0${a.number.slice(3)}` : a.number} label="Copy the mobile money number" />
                </div>
                {a.myReference && (
                  <div className="give-row">
                    <div>
                      <div className="small muted">Put this in the payment note</div>
                      <div className="give-ref">{a.myReference}</div>
                    </div>
                    <CopyButton value={a.myReference} label="Copy your reference" />
                  </div>
                )}
                <ol className="give-steps">
                  <li>Send the money to the number above.</li>
                  <li>Copy the transaction ID from the confirmation SMS.</li>
                  <li>Tap "I've sent it" so the treasurer can confirm your gift.</li>
                </ol>
                <Link to="/give/sent" className="btn btn-primary">
                  I've sent it
                </Link>
              </>
            ) : (
              <p>The church has not set up a mobile money number yet. Please ask the treasurer.</p>
            )}
          </section>
        )
      )}

      <h2 style={{ marginTop: '1.5rem' }}>My gifts</h2>
      <ErrorBanner error={mine.error} onRetry={mine.reload} />
      {mine.loading && !mine.data ? (
        <Spinner />
      ) : (
        mine.data && (
          <>
            {mine.data.items.length === 0 ? (
              <p className="empty">Nothing yet. Gifts you report will show here with their status.</p>
            ) : (
              <ul className="give-list">
                {mine.data.items.map((g) => (
                  <li key={g.id} className="card">
                    <div className="give-row">
                      <strong>{g.givingTypeName}</strong>
                      <strong>{formatMoney(g.amount, 'GHS')}</strong>
                    </div>
                    <div className="give-row small muted">
                      <span>
                        {formatDate(g.sentOn)} · {g.transactionId}
                      </span>
                      <GiftStatusBadge status={g.status} />
                    </div>
                    {g.status === 'Rejected' && g.rejectReason && <div className="small field-error">{g.rejectReason}</div>}
                  </li>
                ))}
              </ul>
            )}
            <Pagination page={mine.data.page} totalPages={mine.data.totalPages} totalCount={mine.data.totalCount} onChange={setPage} />
          </>
        )
      )}
    </>
  );
}

/** The "I've sent it" form: goes to the treasurer's pending list. */
export function GiveSentPage() {
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const account = useAsync(() => api.get<MomoAccount>('/giving/momo-account'), []);
  const today = isoDate(new Date());

  const [typeId, setTypeId] = useState('');
  const [amount, setAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [network, setNetwork] = useState('');
  const [sentOn, setSentOn] = useState(today);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const types = account.data?.types ?? [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const value = Number(amount);
    if (!typeId) return setError(new Error('Choose what you are giving.'));
    if (!Number.isFinite(value) || value <= 0) return setError(new Error('Enter the amount you sent.'));
    setSaving(true);
    try {
      await api.post('/giving/claims', {
        givingTypeId: typeId,
        amount: value,
        transactionId: transactionId.trim(),
        network: nullIfEmpty(network),
        sentOn: sentOn || null,
        note: nullIfEmpty(note)
      });
      toast.success('Sent. The treasurer will confirm your gift.');
      navigate('/give');
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/give" className="small">
            ← Give
          </Link>
          <h1>I've sent it</h1>
        </div>
      </header>

      <ErrorBanner error={account.error} onRetry={account.reload} />

      <form className="card form narrow-form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <Field label="Giving type" htmlFor="gType" required errors={fieldErrors.givingTypeId}>
          <select id="gType" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            <option value="">Choose...</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Amount (GHS)" htmlFor="gAmount" required errors={fieldErrors.amount}>
          <input id="gAmount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
        </Field>
        <Field
          label="Mobile money transaction ID"
          htmlFor="gTxn"
          required
          errors={fieldErrors.transactionId}
          hint="Find it in the confirmation SMS from your network."
        >
          <input id="gTxn" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} maxLength={40} autoCapitalize="characters" />
        </Field>
        <Field label="Network you paid with" htmlFor="gNet" errors={fieldErrors.network}>
          <select id="gNet" value={network} onChange={(e) => setNetwork(e.target.value)}>
            <option value="">Not sure</option>
            {GIFT_NETWORKS.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </Field>
        <Field label="Date sent" htmlFor="gDate" errors={fieldErrors.sentOn}>
          <input id="gDate" type="date" value={sentOn} max={today} onChange={(e) => setSentOn(e.target.value)} />
        </Field>
        <Field label="Note (optional)" htmlFor="gNote" errors={fieldErrors.note}>
          <input id="gNote" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Sending...' : 'Send for confirmation'}
          </button>
        </div>
        <p className="small muted">Your gift is counted once the treasurer confirms it.</p>
      </form>
    </>
  );
}
