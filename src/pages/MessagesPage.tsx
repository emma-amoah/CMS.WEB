import { UpgradeNotice } from '../components/UpgradeNotice';
import { useEntitlements } from '../entitlements/EntitlementsContext';
import { useEffect, useRef, useState } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { fetchAll } from '../api/fetchAll';
import type {
  MemberLookup,
  Ministry,
  Paged,
  SmsAudience,
  SmsAudienceKind,
  SmsBroadcast,
  SmsPreview,
  SmsStatus,
  SmsWallet
} from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { MemberPicker } from '../components/MemberPicker';
import { BuyCreditCard } from '../components/BuyCreditCard';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime } from '../format';

const AUDIENCES: { kind: SmsAudienceKind; label: string; hint: string }[] = [
  { kind: 'ActiveMembers', label: 'All active members', hint: 'Everyone with the status Active.' },
  { kind: 'FirstTimeVisitors', label: 'First-time visitors', hint: 'People with the status Visitor.' },
  { kind: 'Ministry', label: 'A ministry', hint: 'Current members of one ministry.' },
  { kind: 'SelectedMembers', label: 'Chosen members', hint: 'Search for the people you want.' }
];

const TEMPLATES = [
  {
    label: 'Service reminder',
    kind: 'ActiveMembers' as SmsAudienceKind,
    text: 'Hello {FirstName}, a reminder that we gather this Sunday. We look forward to worshipping with you. God bless you.'
  },
  {
    label: 'Visitor follow-up',
    kind: 'FirstTimeVisitors' as SmsAudienceKind,
    text: 'Hello {FirstName}, thank you for worshipping with us. We were glad to have you and would love to see you again. God bless you.'
  }
];

const PAGE_SIZE = 10;

/** Compose and send text messages (Admin only), and see what was sent before. */
export function MessagesPage() {
  const { ent } = useEntitlements();
  if (ent && !ent.allowMessaging) {
    return (
      <>
        <header className="page-header">
          <h1>Messages</h1>
        </header>
        <UpgradeNotice feature="Text messaging" planName={ent.planName} />
      </>
    );
  }
  return <MessagesInner />;
}

function MessagesInner() {
  const { toast, confirm } = useFeedback();
  const navigate = useNavigate();

  const [kind, setKind] = useState<SmsAudienceKind>('ActiveMembers');
  const [ministryId, setMinistryId] = useState('');
  const [chosen, setChosen] = useState<MemberLookup[]>([]);
  const [recentOnly, setRecentOnly] = useState(true);
  const [days, setDays] = useState('14');
  const [message, setMessage] = useState('');

  const [preview, setPreview] = useState<SmsPreview | null>(null);
  const [previewError, setPreviewError] = useState<Error | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<Error | null>(null);
  const [page, setPage] = useState(1);

  const messageRef = useRef<HTMLTextAreaElement>(null);

  const status = useAsync(() => api.get<SmsStatus>('/sms/status'), []);
  const credit = useAsync(() => api.get<SmsWallet>('/sms/credit'), []);
  // Only churches that actually use prepaid credit are warned (they have some history of it)
  const creditLow =
    !!status.data &&
    !!credit.data &&
    credit.data.entries.length > 0 &&
    status.data.walletCredits <= (status.data.lowCreditWarning ?? 100);
  const ministries = useAsync(() => fetchAll<Ministry>('/ministries'), []);
  const history = useAsync(() => api.get<Paged<SmsBroadcast>>('/sms/broadcasts', { page, pageSize: PAGE_SIZE }), [page]);

  // What the API needs to know about who the message is for; null while the choice is incomplete
  const audience: SmsAudience | null = (() => {
    if (kind === 'Ministry') return ministryId ? { kind, ministryId } : null;
    if (kind === 'SelectedMembers') return chosen.length ? { kind, memberIds: chosen.map((m) => m.id) } : null;
    if (kind === 'FirstTimeVisitors') {
      const n = Number.parseInt(days, 10);
      return recentOnly && n >= 1 && n <= 365 ? { kind, addedWithinDays: n } : recentOnly ? null : { kind };
    }
    return { kind };
  })();
  const audienceKey = JSON.stringify(audience);

  // Re-check who would receive it whenever the audience or the text changes
  useEffect(() => {
    if (!audience) {
      setPreview(null);
      setPreviewError(null);
      return;
    }
    let cancelled = false;
    setPreviewing(true);
    const timer = window.setTimeout(() => {
      api
        .post<SmsPreview>('/sms/preview', { audience, message: message.trim() || null })
        .then((result) => {
          if (cancelled) return;
          setPreview(result);
          setPreviewError(null);
        })
        .catch((e: Error) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(e);
        })
        .finally(() => {
          if (!cancelled) setPreviewing(false);
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audienceKey, message]);

  function insert(token: string) {
    const el = messageRef.current;
    if (!el) {
      setMessage((m) => m + token);
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    setMessage(message.slice(0, start) + token + message.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function send() {
    if (!audience || !preview) return;
    const people = `${preview.eligibleCount} ${preview.eligibleCount === 1 ? 'person' : 'people'}`;
    if (!(await confirm({ title: 'Send this message?', message: `It will be sent to ${people}. Text message charges apply and a sent message cannot be recalled.`, confirmLabel: 'Send message' }))) return;

    setSending(true);
    setSendError(null);
    try {
      const created = await api.post<SmsBroadcast>('/sms/broadcasts', { message: message.trim(), audience });
      toast.success('Message submitted for sending.');
      navigate(`/messages/${created.id}`);
    } catch (e) {
      setSendError(e as Error);
      setSending(false);
    }
  }

  const configured = status.data?.configured ?? true;
  const tooMany = !!preview && preview.eligibleCount > preview.maxRecipients;
  const canSend =
    configured && !!audience && !!preview && preview.eligibleCount > 0 && !tooMany && message.trim().length >= 2 && !previewError && !sending;
  const length = preview?.characters || message.length;

  return (
    <>
      <header className="page-header">
        <h1>Messages</h1>
      </header>

      {status.data && !status.data.configured && (
        <div className="banner banner-warning">
          <div>
            Text messaging is not set up yet, so messages cannot be sent. Add the BMS API key and Sender ID to the API settings (
            <code>Sms__Enabled</code>, <code>Sms__ApiKey</code>, <code>Sms__SenderId</code> in the API's <code>.env</code> file). You can still
            preview who a message would reach.
          </div>
        </div>
      )}
      <ErrorBanner error={status.error} onRetry={status.reload} />

      {status.data && status.data.configured && (
        <p className="muted small sms-allowance">
          Texts go out as <strong>{status.data.senderId}</strong>
          {status.data.usingDefaultSender ? ' (the shared default sender)' : ''}.{' '}
          {status.data.monthlyLimit === null
            ? `${status.data.usedThisMonth} sent this month, no monthly limit.`
            : `${status.data.usedThisMonth} of ${status.data.monthlyLimit} texts used this month (${status.data.remainingThisMonth} left). A long message counts as more than one.`}
          {status.data.walletCredits > 0 && ` Prepaid credit: ${status.data.walletCredits}.`}
        </p>
      )}
      {status.data && status.data.remainingThisMonth === 0 && status.data.walletCredits === 0 && (
        <div className="banner banner-warning">
          <div>
            This month&apos;s text limit is used up. It resets at the start of next month. Ask your administrator about a bigger plan or more text credit.
          </div>
        </div>
      )}
      {creditLow && (
        <div className="banner banner-warning">
          <div>
            Your prepaid text credit is running low: {status.data?.walletCredits} left. Buy more below, or ask Overseer, so your messages keep going out.
          </div>
        </div>
      )}
      {status.data && status.data.remainingThisMonth === 0 && status.data.walletCredits > 0 && !creditLow && (
        <div className="banner banner-info">
          <div>
            This month&apos;s plan texts are used up. New messages now use your prepaid text credit ({status.data.walletCredits} left).
          </div>
        </div>
      )}
      <BuyCreditCard
        onChanged={() => {
          credit.reload();
          status.reload();
        }}
      />
      {credit.data && (credit.data.credits > 0 || credit.data.entries.length > 0) && <CreditCard wallet={credit.data} />}

      <section className="card form sms-composer">
        <h2>New message</h2>

        <h3 className="sms-step">
          <span className="sms-step-num">1</span> Who should receive it?
        </h3>
        <fieldset className="sms-audience">
          <legend className="sr-only">Send to</legend>
          {AUDIENCES.map((a) => (
            <label key={a.kind} className="sms-option">
              <input type="radio" name="audience" checked={kind === a.kind} onChange={() => setKind(a.kind)} />
              <span className="sms-option-text">
                <strong>{a.label}</strong>
                <span className="small muted">{a.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {kind === 'FirstTimeVisitors' && (
          <div className="sms-sub">
            <label className="check">
              <input type="checkbox" checked={recentOnly} onChange={(e) => setRecentOnly(e.target.checked)} />
              Only visitors added in the last
            </label>
            <input
              type="number"
              className="sms-days"
              min={1}
              max={365}
              value={days}
              disabled={!recentOnly}
              aria-label="Days"
              onChange={(e) => setDays(e.target.value)}
            />
            <span>days</span>
          </div>
        )}

        {kind === 'Ministry' && (
          <Field label="Ministry" htmlFor="smsMinistry">
            <select id="smsMinistry" value={ministryId} onChange={(e) => setMinistryId(e.target.value)}>
              <option value="">Choose a ministry</option>
              {(ministries.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        {kind === 'SelectedMembers' && (
          <Field label="Add members" htmlFor="smsMembers">
            <MemberPicker
              id="smsMembers"
              value={null}
              emptyLabel="Search to add a member"
              onChange={(m) => {
                if (m && !chosen.some((c) => c.id === m.id)) setChosen([...chosen, m]);
              }}
            />
            {chosen.length > 0 && (
              <ul className="sms-chips">
                {chosen.map((m) => (
                  <li key={m.id}>
                    {m.fullName}
                    <button type="button" aria-label={`Remove ${m.fullName}`} onClick={() => setChosen(chosen.filter((c) => c.id !== m.id))}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        )}

        <h3 className="sms-step">
          <span className="sms-step-num">2</span> Write the message
        </h3>
        <Field label="Message" htmlFor="smsMessage" required>
          <textarea
            id="smsMessage"
            ref={messageRef}
            rows={5}
            maxLength={640}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Type your message"
          />
          <div className="sms-tools">
            <span className="small muted">Insert:</span>
            <button type="button" className="btn btn-small" onClick={() => insert('{FirstName}')}>
              First name
            </button>
            <button type="button" className="btn btn-small" onClick={() => insert('{FullName}')}>
              Full name
            </button>
            <span className="small muted sms-count">
              {length} characters
              {preview && preview.segments > 0 ? ` · ${preview.segments} SMS ${preview.segments === 1 ? 'part' : 'parts'} each` : ''}
            </span>
          </div>
          <div className="sms-tools">
            <span className="small muted">Start from:</span>
            {TEMPLATES.map((t) => (
              <button
                key={t.label}
                type="button"
                className="btn btn-small"
                onClick={() => {
                  setMessage(t.text);
                  setKind(t.kind);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </Field>

        <h3 className="sms-step">
          <span className="sms-step-num">3</span> Check and send
        </h3>
        <div className="sms-preview" aria-live="polite">
          {previewError && <ErrorBanner error={previewError} />}
          {!audience && <p className="muted">Finish choosing who the message is for to see how many people it will reach.</p>}
          {audience && !preview && !previewError && <p className="muted">Checking recipients...</p>}
          {preview && (
            <>
              <p>
                <strong>
                  {preview.eligibleCount} {preview.eligibleCount === 1 ? 'person' : 'people'}
                </strong>{' '}
                will receive this{previewing ? ' (updating...)' : ''}.
              </p>
              {(preview.noPhoneCount > 0 || preview.invalidPhoneCount > 0 || preview.duplicatePhoneCount > 0) && (
                <p className="small muted">
                  Left out:
                  {preview.noPhoneCount > 0 ? ` ${preview.noPhoneCount} with no phone number;` : ''}
                  {preview.invalidPhoneCount > 0 ? ` ${preview.invalidPhoneCount} with a number that looks wrong;` : ''}
                  {preview.duplicatePhoneCount > 0 ? ` ${preview.duplicatePhoneCount} sharing a number already included.` : ''}
                </p>
              )}
              {tooMany && (
                <div className="banner banner-warning">
                  That is more than the limit of {preview.maxRecipients} per message. Choose a smaller audience.
                </div>
              )}
              {preview.samples.length > 0 && (
                <div className="sms-samples">
                  <div className="small muted">How it will look:</div>
                  {preview.samples.map((s) => (
                    <div key={s.phone} className="sms-sample">
                      <div className="small muted">
                        {s.recipientName} · {s.phone}
                      </div>
                      {s.content}
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <ErrorBanner error={sendError} />
        <div className="form-actions">
          <button type="button" className="btn btn-primary" disabled={!canSend} onClick={send}>
            {sending ? 'Sending...' : preview && preview.eligibleCount > 0 ? `Send to ${preview.eligibleCount}` : 'Send'}
          </button>
        </div>
      </section>

      <h2 className="section-title">Sent messages</h2>
      <ErrorBanner error={history.error} onRetry={history.reload} />
      {history.loading && !history.data ? (
        <Spinner />
      ) : (
        history.data && (
          <div className="card table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Sent</th>
                    <th>To</th>
                    <th>Message</th>
                    <th className="num">Accepted by BMS</th>
                    <th className="num">Failed</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.items.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No messages sent yet.
                      </td>
                    </tr>
                  )}
                  {history.data.items.map((b) => (
                    <tr key={b.id}>
                      <td>
                        <Link to={`/messages/${b.id}`}>{formatDateTime(b.createdAt)}</Link>
                      </td>
                      <td>{b.audienceLabel}</td>
                      <td className="sms-snippet">{b.message}</td>
                      <td className="num">
                        {b.sentCount} / {b.recipientCount}
                      </td>
                      <td className="num">{b.failedCount}</td>
                      <td>
                        <span className={`badge ${b.status === 'Completed' ? 'badge-active' : 'badge-visitor'}`}>{b.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={history.data.page} totalPages={history.data.totalPages} totalCount={history.data.totalCount} onChange={setPage} />
          </div>
        )
      )}
    </>
  );
}

const CREDIT_KIND_LABEL: Record<string, string> = {
  TopUp: 'Credit added',
  Adjustment: 'Credit adjusted',
  Spend: 'Used for a message',
  Refund: 'Given back (not delivered)'
};

/** Prepaid text credit: what is left and what happened to it lately. */
function CreditCard({ wallet }: { wallet: SmsWallet }) {
  return (
    <details className="card sms-credit">
      <summary>
        <strong>Prepaid text credit: {wallet.credits}</strong>
        <span className="muted small"> (used after your plan&apos;s monthly texts)</span>
      </summary>
      {wallet.entries.length === 0 ? (
        <p className="muted small">Nothing recorded yet.</p>
      ) : (
        <ul className="credit-list">
          {wallet.entries.map((e) => (
            <li key={e.id}>
              <span>
                {CREDIT_KIND_LABEL[e.kind] ?? e.kind}
                {e.note && e.kind === 'Adjustment' && <span className="muted small"> ({e.note})</span>}
                <span className="muted small credit-when">{formatDateTime(e.createdAt)}</span>
              </span>
              <strong className={e.amount > 0 ? 'credit-in' : 'credit-out'}>{e.amount > 0 ? `+${e.amount}` : e.amount}</strong>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
