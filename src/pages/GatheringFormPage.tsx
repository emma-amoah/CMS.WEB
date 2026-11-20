import { useEffect, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import { GATHERING_TYPES, type Gathering, type GatheringInput } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { useAsync } from '../hooks/useAsync';
import { formatTime, humanize, nullIfEmpty, toApiTime } from '../format';

interface FormState {
  title: string;
  type: string;
  date: string;
  startTime: string;
  location: string;
  notes: string;
}

function today(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

const EMPTY: FormState = { title: '', type: 'SundayService', date: today(), startTime: '', location: '', notes: '' };

export function GatheringFormPage() {
  const { toast } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();

  const existing = useAsync(() => (id ? api.get<Gathering>(`/gatherings/${id}`) : Promise.resolve(undefined)), [id]);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [rowVersion, setRowVersion] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const g = existing.data;
    if (g) {
      setForm({
        title: g.title,
        type: g.type,
        date: g.date,
        startTime: formatTime(g.startTime),
        location: g.location ?? '',
        notes: g.notes ?? ''
      });
      setRowVersion(g.rowVersion);
    }
  }, [existing.data]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const input: GatheringInput = {
      title: form.title.trim(),
      type: form.type as GatheringInput['type'],
      date: nullIfEmpty(form.date),
      startTime: toApiTime(form.startTime),
      location: nullIfEmpty(form.location),
      notes: nullIfEmpty(form.notes)
    };

    try {
      if (isEdit) {
        const saved = await api.put<Gathering>(`/gatherings/${id}`, { ...input, rowVersion });
        toast.success('Gathering updated.');
        navigate(`/gatherings/${saved.id}/attendance`);
      } else {
        const created = await api.post<Gathering>('/gatherings', input);
        toast.success('Gathering added.');
        navigate(`/gatherings/${created.id}/attendance`);
      }
    } catch (err) {
      setError(err as Error);
      setSaving(false);
    }
  }

  if (isEdit && existing.loading && !existing.data) return <Spinner />;
  if (isEdit && existing.error) return <ErrorBanner error={existing.error} onRetry={existing.reload} />;

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/gatherings" className="small">
            ← Attendance
          </Link>
          <h1>{isEdit ? 'Edit gathering' : 'New gathering'}</h1>
        </div>
      </header>

      <form className="card form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        {conflict && isEdit && (
          <div className="banner banner-warning">
            Someone else changed this gathering while you were editing.{' '}
            <button
              type="button"
              className="btn btn-small"
              onClick={() => {
                setError(null);
                setSaving(false);
                existing.reload();
              }}
            >
              Reload latest
            </button>
          </div>
        )}

        <div className="form-grid">
          <Field label="Title" htmlFor="title" required errors={fieldErrors.title}>
            <input id="title" value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={150} />
          </Field>
          <Field label="Type" htmlFor="type" required errors={fieldErrors.type}>
            <select id="type" value={form.type} onChange={(e) => set('type', e.target.value)}>
              {GATHERING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {humanize(t)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date" htmlFor="date" required errors={fieldErrors.date}>
            <input id="date" type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label="Start time" htmlFor="startTime" errors={fieldErrors.startTime}>
            <input id="startTime" type="time" value={form.startTime} onChange={(e) => set('startTime', e.target.value)} />
          </Field>
          <Field label="Location" htmlFor="location" errors={fieldErrors.location}>
            <input id="location" value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={150} />
          </Field>
        </div>

        <Field label="Notes" htmlFor="notes" errors={fieldErrors.notes}>
          <textarea id="notes" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} maxLength={500} />
        </Field>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create gathering'}
          </button>
          <Link to="/gatherings" className="btn">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
