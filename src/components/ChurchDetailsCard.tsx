import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';
import { ChurchLocationFields, EMPTY_LOCATION, locationPayload, type ChurchLocation } from './ChurchLocationFields';
import { ErrorBanner, Spinner } from './Feedback';

interface ChurchDetails {
  foundedOn: string | null;
  region: string | null;
  town: string | null;
  area: string | null;
  memberIdPrefix: string | null;
}

/** The church's own location and date founded (Settings). */
export function ChurchDetailsCard() {
  const { toast } = useFeedback();
  const details = useAsync(() => api.get<ChurchDetails>('/church-details'), []);
  const [form, setForm] = useState<ChurchLocation>(EMPTY_LOCATION);
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = details.data;
    if (d) setForm({ foundedOn: d.foundedOn ?? '', region: d.region ?? '', town: d.town ?? '', area: d.area ?? '' });
  }, [details.data]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await api.put('/church-details', locationPayload(form));
      toast.success('Church details saved.');
    } catch (err) {
      setError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  if (details.loading && !details.data) return <Spinner />;
  if (details.error) return <ErrorBanner error={details.error} onRetry={details.reload} />;

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>Church details</h2>
      {details.data?.memberIdPrefix && (
        <p className="muted small">
          Membership IDs start with <strong>{details.data.memberIdPrefix}</strong>.
        </p>
      )}
      <ErrorBanner error={error} />
      <ChurchLocationFields idPrefix="church" value={form} onChange={setForm} required errors={error instanceof ApiError ? error.fieldErrors : {}} />
      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </form>
  );
}
