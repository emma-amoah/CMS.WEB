import { useEffect, useState, type FormEvent } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { ApiError, api } from '../api/client';
import type { ChurchRole, PermissionInfo } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Field } from '../components/Field';
import { Modal } from '../components/Modal';
import { useAsync } from '../hooks/useAsync';
import { useEntitlements } from '../entitlements/EntitlementsContext';

/** Roles: what each kind of person in the church may do. Built-in roles can be adjusted, the church can add its own. */
export function RolesPage() {
  const { toast, confirm } = useFeedback();
  const { ent } = useEntitlements();
  // null while loading or for churches without plans: nothing is hidden
  const canMakeRoles = ent?.allowCustomRoles ?? true;
  const roles = useAsync(() => api.get<ChurchRole[]>('/roles'), []);
  const catalogue = useAsync(() => api.get<PermissionInfo[]>('/roles/permissions'), []);
  // null = closed, 'new' = making one, otherwise the role being edited
  const [editing, setEditing] = useState<ChurchRole | 'new' | null>(null);

  async function remove(role: ChurchRole) {
    if (!(await confirm({ title: `Delete the ${role.name} role?`, message: 'This cannot be undone.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    try {
      await api.del(`/roles/${role.id}`);
      toast.success(`${role.name} was deleted.`);
      roles.reload();
    } catch (e) {
      toast.error(e as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <div>
          <h1>Roles</h1>
          <p className="muted">Decide what each kind of person in your church can do. Give a role to someone on the Users page.</p>
          {!canMakeRoles && (
            <p className="muted small">Your plan includes the five built-in roles. Making your own roles, for example for ministry leaders, is part of the Standard and Premium plans.</p>
          )}
        </div>
        {canMakeRoles && (
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')} disabled={!catalogue.data}>
            New role
          </button>
        )}
      </header>

      <ErrorBanner error={roles.error ?? catalogue.error} onRetry={() => { roles.reload(); catalogue.reload(); }} />
      {roles.loading && !roles.data ? (
        <Spinner />
      ) : (
        roles.data && (
          <ul className="role-list">
            {roles.data.map((r) => (
              <li key={r.id} className="card role-item">
                <div className="role-main">
                  <div className="role-title">
                    <strong>{r.name}</strong>
                    {r.isSystem && <span className="badge badge-visitor">Built in</span>}
                  </div>
                  {r.description && <p className="muted small">{r.description}</p>}
                  <p className="muted small">
                    {r.userCount} {r.userCount === 1 ? 'person' : 'people'} · {r.permissions.length} {r.permissions.length === 1 ? 'ability' : 'abilities'}
                  </p>
                </div>
                <div className="role-actions">
                  <button type="button" className="btn btn-small" onClick={() => setEditing(r)} disabled={!catalogue.data}>
                    Edit
                  </button>
                  {!r.isSystem && (
                    <button type="button" className="btn btn-small btn-danger-outline" onClick={() => void remove(r)}>
                      Delete
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )
      )}

      {catalogue.data && (
        <RoleEditor
          role={editing}
          catalogue={catalogue.data}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            roles.reload();
          }}
        />
      )}
    </>
  );
}

function RoleEditor({
  role,
  catalogue,
  onClose,
  onSaved
}: {
  role: ChurchRole | 'new' | null;
  catalogue: PermissionInfo[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { toast } = useFeedback();
  const existing = role && role !== 'new' ? role : null;
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};

  useEffect(() => {
    if (role === null) return;
    setName(existing?.name ?? '');
    setDescription(existing?.description ?? '');
    setPicked(new Set(existing?.permissions ?? []));
    setError(null);
  }, [role, existing]);

  const groups = catalogue.reduce<Record<string, PermissionInfo[]>>((acc, p) => {
    (acc[p.group] ??= []).push(p);
    return acc;
  }, {});

  function toggle(keys: string[], on: boolean) {
    setPicked((prev) => {
      const next = new Set(prev);
      keys.forEach((k) => (on ? next.add(k) : next.delete(k)));
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const body = { name: name.trim(), description: description.trim() || null, permissions: [...picked] };
    try {
      if (existing) await api.put(`/roles/${existing.id}`, body);
      else await api.post('/roles', body);
      toast.success(existing ? 'Role saved.' : 'Role created.');
      onSaved();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={role !== null} title={existing ? `Edit ${existing.name}` : 'New role'} onClose={onClose} wide>
      <form onSubmit={submit} noValidate>
        <ErrorBanner error={error} />
        <Field label="Role name" htmlFor="role-name" required errors={fieldErrors.name}>
          <input
            id="role-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            disabled={existing?.isSystem}
            autoFocus={!existing}
          />
        </Field>
        <Field label="Description" htmlFor="role-desc" errors={fieldErrors.description} hint="Optional. Helps whoever gives out roles pick the right one.">
          <input id="role-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </Field>

        <div className="perm-groups">
          {Object.entries(groups).map(([group, items]) => {
            const keys = items.map((p) => p.key);
            const all = keys.every((k) => picked.has(k));
            return (
              <fieldset key={group} className="perm-group">
                <legend>{group}</legend>
                <button type="button" className="btn-link small" onClick={() => toggle(keys, !all)}>
                  {all ? 'Clear all' : 'Select all'}
                </button>
                {items.map((p) => (
                  <label key={p.key} className="perm-row">
                    <input type="checkbox" checked={picked.has(p.key)} onChange={(e) => toggle([p.key], e.target.checked)} />
                    <span>
                      <strong>{p.label}</strong>
                      <span className="muted small">{p.description}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Saving...' : 'Save role'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
