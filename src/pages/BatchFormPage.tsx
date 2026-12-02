import { useEffect, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { Gathering, GivingBatch, GivingBatchInput, Paged } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { useAsync } from '../hooks/useAsync';
import { formatDate, isoDate, nullIfEmpty } from '../format';

export function BatchFormPage() {
  const { toast } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { can } = useAuth();

  const existing = useAsync(() => (id ? api.get<GivingBatch>(`/giving/batches/${id}`) : Promise.resolve(undefined)), [id]);

  // Only roles that take attendance may list gatherings; anyone else simply keeps whatever link a batch already has
  const canPickGathering = can(P.attendanceManage);
  const gatherings = useAsync(
    () => (canPickGathering ? api.get<Paged<Gathering>>('/gatherings', { pageSize: 50 }) : Promise.resolve(undefined)),
    [canPickGathering]
  );

  const [date, setDate] = useState(isoDate(new Date()));
  const [description, setDescription] = useState('');
  const [declaredTotal, setDeclaredTotal] = useState('');
  const [gatheringId, setGatheringId] = useState('');
  const [rowVersion, setRowVersion] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const b = existing.data;
    if (b) {
      setDate(b.date);
      setDescription(b.description ?? '');
      setDeclaredTotal(String(b.declaredTotal));
      setGatheringId(b.gatheringId ?? '');
      setRowVersion(b.rowVersion);
    }
  }, [existing.data]);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const total = Number.parseFloat(declaredTotal);
    if (Number.isNaN(total) || total < 0) {
      setError(new Error('Enter the total counted for this batch (0 or more).'));
      return;
    }

    const input: GivingBatchInput = {
      date: nullIfEmpty(date),
      description: nullIfEmpty(description),
      gatheringId: nullIfEmpty(gatheringId),
      declaredTotal: Math.round(total * 100) / 100
    };

    setSaving(true);
    try {
      const saved = isEdit
        ? await api.put<GivingBatch>(`/giving/batches/${id}`, { ...input, rowVersion })
        : await api.post<GivingBatch>('/giving/batches', input);
      toast.success(isEdit ? 'Batch updated.' : 'Batch created.');
      navigate(`/giving/batches/${saved.id}`);
    } catch (err) {
      setError(err as Error);
      setSaving(false);
    }
  }

  if (isEdit && existing.loading && !existing.data) return <Spinner />;
  if (isEdit && existing.error) return <ErrorBanner error={existing.error} onRetry={existing.reload} />;
  if (existing.data && existing.data.status === 'Closed') {
    return (
      <div className="card narrow">
        <h1>Batch is closed</h1>
        <p className="muted">Closed batches cannot be edited. An administrator can reopen it with a reason.</p>
        <Link to={`/giving/batches/${existing.data.id}`}>Back to batch</Link>
      </div>
    );
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to={isEdit ? `/giving/batches/${id}` : '/giving'} className="small">
            ← Back
          </Link>
          <h1>{isEdit ? 'Edit batch' : 'New batch'}</h1>
        </div>
      </header>

      <form className="card form narrow-form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        {conflict && isEdit && (
          <div className="banner banner-warning">
            This batch changed while you were editing.{' '}
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setError(null);
                existing.reload();
              }}
            >
              Reload latest
            </button>
          </div>
        )}

        <Field label="Date" htmlFor="date" required errors={fieldErrors.date}>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Description" htmlFor="description" hint="For example: Sunday 9 Nov, first service" errors={fieldErrors.description}>
          <input id="description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </Field>
        <Field
          label="Declared total (GHS)"
          htmlFor="declaredTotal"
          required
          hint="What was counted. The batch can only be closed when the recorded contributions add up to exactly this."
          errors={fieldErrors.declaredTotal}
        >
          <input
            id="declaredTotal"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0"
            value={declaredTotal}
            onChange={(e) => setDeclaredTotal(e.target.value)}
          />
        </Field>

        {canPickGathering && (
          <Field label="Gathering" htmlFor="gatheringId" errors={fieldErrors.gatheringId}>
            <select id="gatheringId" value={gatheringId} onChange={(e) => setGatheringId(e.target.value)}>
              <option value="">Not linked</option>
              {gatherings.data?.items.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title} ({formatDate(g.date)})
                </option>
              ))}
            </select>
          </Field>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create batch'}
          </button>
          <Link to={isEdit ? `/giving/batches/${id}` : '/giving'} className="btn">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
