import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, api } from '../api/client';
import type { GivingType, Paged } from '../api/types';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { Field } from '../components/Field';
import { useAsync } from '../hooks/useAsync';
import { nullIfEmpty } from '../format';

export function GivingTypesPage() {
  const { data, error, loading, reload } = useAsync(() => api.get<Paged<GivingType>>('/giving/types', { pageSize: 100 }), []);

  const [editing, setEditing] = useState<GivingType | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<Error | null>(null);
  const [actionError, setActionError] = useState<Error | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fieldErrors = formError instanceof ApiError ? formError.fieldErrors : {};

  function startEdit(t: GivingType | null) {
    setEditing(t);
    setName(t?.name ?? '');
    setDescription(t?.description ?? '');
    setIsActive(t?.isActive ?? true);
    setFormError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setNotice(null);
    setSaving(true);
    const body = { name: name.trim(), description: nullIfEmpty(description), isActive };
    try {
      if (editing) await api.put(`/giving/types/${editing.id}`, { ...body, rowVersion: editing.rowVersion });
      else await api.post('/giving/types', body);
      setNotice(editing ? 'Giving type updated.' : 'Giving type added.');
      startEdit(null);
      reload();
    } catch (err) {
      setFormError(err as Error);
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: GivingType) {
    if (!window.confirm(`Delete the "${t.name}" giving type?`)) return;
    setActionError(null);
    setNotice(null);
    try {
      await api.del(`/giving/types/${t.id}`);
      setNotice(`"${t.name}" was deleted.`);
      if (editing?.id === t.id) startEdit(null);
      reload();
    } catch (e) {
      setActionError(e as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <Link to="/giving" className="small">
            ← Giving
          </Link>
          <h1>Giving types</h1>
        </div>
      </header>

      <SuccessBanner message={notice} />
      <ErrorBanner error={actionError} />
      <ErrorBanner error={error} onRetry={reload} />

      <form className="card form narrow-form" onSubmit={submit} noValidate>
        <h2>{editing ? `Edit "${editing.name}"` : 'Add a giving type'}</h2>
        <ErrorBanner error={formError} />
        <Field label="Name" htmlFor="typeName" required errors={fieldErrors.name}>
          <input id="typeName" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </Field>
        <Field label="Description" htmlFor="typeDescription" errors={fieldErrors.description}>
          <input id="typeDescription" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </Field>
        <label className="check">
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Active
        </label>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Add type'}
          </button>
          {editing && (
            <button type="button" className="btn" onClick={() => startEdit(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>

      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <div className="card table-card" style={{ marginTop: '1rem' }}>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={4} className="empty">
                        No giving types yet. Add one above (for example Tithe, Offering, Building Fund).
                      </td>
                    </tr>
                  )}
                  {data.items.map((t) => (
                    <tr key={t.id}>
                      <td>{t.name}</td>
                      <td className="wrap">{t.description ?? ''}</td>
                      <td>
                        <span className={`badge ${t.isActive ? 'badge-active' : 'badge-inactive'}`}>{t.isActive ? 'Active' : 'Inactive'}</span>
                      </td>
                      <td className="row-actions">
                        <button type="button" className="btn btn-small" onClick={() => startEdit(t)}>
                          Edit
                        </button>
                        <button type="button" className="btn btn-small btn-danger-outline" onClick={() => remove(t)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}
    </>
  );
}
