import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import type { PlatformSms } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { StatCard } from '../components/StatCard';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';

const NUMBER = new Intl.NumberFormat('en-GH');

/** The SMS provider's credit left, and the level at which the back office warns that it is running low. */
export function SmsCreditPage() {
  const { data, error, loading, reload } = useAsync(() => api.get<PlatformSms>('/platform/sms'), []);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return null;

  const known = data.providerBalance !== null;
  // The form is keyed on the saved level, so it starts over from the new value after a save or a reset
  const formKey = `${data.warningIsCustom ? 'own' : 'default'}-${data.lowBalanceWarning}`;

  return (
    <>
      <header className="page-header">
        <h1>Text credit</h1>
        <button type="button" className="btn btn-small" onClick={reload} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {!data.providerConfigured && (
        <div className="banner banner-warning" role="alert">
          <span>
            <strong>Text messaging is not set up.</strong> Add the SMS provider settings in Azure, then come back to see the credit.
          </span>
        </div>
      )}

      {data.providerConfigured && !known && (
        <div className="banner banner-warning" role="alert">
          <span>
            <strong>Could not read the credit.</strong> {data.balanceError ?? 'The provider did not answer.'} Try Refresh in a moment.
          </span>
        </div>
      )}

      {data.isLow && known && (
        <div className="banner banner-warning" role="alert">
          <span>
            <strong>Text credit is running low:</strong> {NUMBER.format(data.providerBalance!)} left, and your warning level is{' '}
            {NUMBER.format(data.lowBalanceWarning)}. Top up the SMS provider account before churches' texts start failing.
          </span>
        </div>
      )}

      <div className="stat-cards">
        <StatCard
          icon="message"
          tone={data.isLow ? 'orange' : 'green'}
          label="Credit left"
          value={known ? NUMBER.format(data.providerBalance!) : 'Unknown'}
          note={known ? (data.isLow ? 'At or below your warning level' : 'Above your warning level') : 'Could not be read'}
        />
        <StatCard
          icon="check"
          tone="teal"
          label="Bonus credit"
          value={data.providerBonus !== null ? NUMBER.format(data.providerBonus) : 'None'}
          note="Extra credit from the provider"
        />
        <StatCard
          icon="bell"
          tone="purple"
          label="Warning level"
          value={NUMBER.format(data.lowBalanceWarning)}
          note={data.warningIsCustom ? 'Your own level' : 'Default level'}
        />
        <StatCard
          icon="edit"
          tone="blue"
          label="Used this month"
          value={NUMBER.format(data.totalUsedThisMonth)}
          note="Message parts, all churches"
        />
      </div>

      <WarningForm key={formKey} data={data} onSaved={reload} />
    </>
  );
}

function WarningForm({ data, onSaved }: { data: PlatformSms; onSaved: () => void }) {
  const { toast } = useFeedback();
  const [level, setLevel] = useState(String(data.lowBalanceWarning));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  async function save(value: number | null, done: string) {
    setBusy(true);
    setError(null);
    try {
      await api.put('/platform/sms/warning', { lowBalanceWarning: value });
      toast.success(done);
      onSaved();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const trimmed = level.trim();
    const n = Number(trimmed);
    if (trimmed === '' || !Number.isInteger(n) || n < 0 || n > 1_000_000) {
      setError(new Error('Enter a whole number from 0 to 1,000,000.'));
      return;
    }
    void save(n, 'Warning level saved.');
  }

  return (
    <section className="dash-card panel dash-card-gap">
      <div className="panel-head">
        <h2>Warning level</h2>
      </div>
      <p className="small muted" style={{ marginBottom: '1rem' }}>
        The back office warns you when the credit is at or below this number. The default is {NUMBER.format(data.defaultLowBalanceWarning)}.
      </p>
      <form onSubmit={submit} noValidate>
        {error && !(error instanceof ApiError) && <div className="field-error">{error.message}</div>}
        {error instanceof ApiError && !fieldErrors.lowBalanceWarning && <ErrorBanner error={error} />}
        <Field
          label="Warn me at or below"
          htmlFor="sms-warn"
          errors={fieldErrors.lowBalanceWarning}
          hint="Use 0 to be warned only when it is all gone."
        >
          <input
            id="sms-warn"
            type="number"
            inputMode="numeric"
            min={0}
            max={1000000}
            step={1}
            value={level}
            onChange={(e) => setLevel(e.target.value)}
          />
        </Field>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save'}
          </button>
          {data.warningIsCustom && (
            <button type="button" className="btn" disabled={busy} onClick={() => void save(null, 'Back to the default level.')}>
              Use the default ({NUMBER.format(data.defaultLowBalanceWarning)})
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
