import { useEffect, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { Ministry, MinistryInput, MinistryKind } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { useAsync } from '../hooks/useAsync';
import { nullIfEmpty } from '../format';

export function MinistryFormPage() {
  const { toast } = useFeedback();
  const { id } = useParams<{ id: string }>();
  const isEdit = !!id;
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const existing = useAsync(() => (id ? api.get<Ministry>(`/ministries/${id}`) : Promise.resolve(undefined)), [id]);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<MinistryKind>(params.get('kind') === 'SpecialGroup' ? 'SpecialGroup' : 'Ministry');
  const [endsOn, setEndsOn] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [rowVersion, setRowVersion] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const m = existing.data;
    if (m) {
      setName(m.name);
      setKind(m.kind);
      setEndsOn(m.endsOn ?? '');
      setDescription(m.description ?? '');
      setIsActive(m.isActive);
      setRowVersion(m.rowVersion);
    }
  }, [existing.data]);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);

    const input: MinistryInput = {
      name: name.trim(),
      kind,
      endsOn: kind === 'SpecialGroup' ? nullIfEmpty(endsOn) : null,
      description: nullIfEmpty(description),
      isActive
    };

    try {
      const saved = isEdit
        ? await api.put<Ministry>(`/ministries/${id}`, { ...input, rowVersion })
        : await api.post<Ministry>('/ministries', input);
      toast.success(isEdit ? 'Ministry updated.' : 'Ministry created.');
      navigate(`/ministries/${saved.id}`);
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
          <Link to={isEdit ? `/ministries/${id}` : '/ministries'} className="small">
            ← Back
          </Link>
          <h1>{isEdit ? 'Edit ministry' : 'New ministry'}</h1>
        </div>
      </header>

      <form className="card form narrow-form" onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        {conflict && (
          <div className="banner banner-warning">
            {isEdit ? (
              <>
                Someone else changed this ministry while you were editing.{' '}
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
              </>
            ) : (
              'A ministry with that name already exists.'
            )}
          </div>
        )}

        <Field label="Type" htmlFor="kind">
          <select id="kind" value={kind} onChange={(e) => setKind(e.target.value as MinistryKind)}>
            <option value="Ministry">Ministry (visible to everyone)</option>
            <option value="SpecialGroup">Special group (only members, pastors and admins see it)</option>
          </select>
        </Field>
        <Field label="Name" htmlFor="name" required errors={fieldErrors.name}>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </Field>
        <Field label="Description" htmlFor="description" errors={fieldErrors.description}>
          <textarea id="description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
        </Field>
        {kind === 'SpecialGroup' && (
          <Field label="Expected to finish (optional)" htmlFor="endsOn" errors={fieldErrors.endsOn}>
            <input id="endsOn" type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} />
          </Field>
        )}
        <label className="check">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          {kind === 'SpecialGroup' ? 'Ongoing (untick when the group is completed)' : 'Active'}
        </label>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Create ministry'}
          </button>
          <Link to={isEdit ? `/ministries/${id}` : '/ministries'} className="btn">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
