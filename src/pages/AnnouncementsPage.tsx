import { useState } from 'react';
import { api } from '../api/client';
import type { Announcement, Paged } from '../api/types';
import { AnnouncementForm } from '../components/AnnouncementForm';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';
import { formatDate } from '../format';

type Panel = { mode: 'none' } | { mode: 'new' } | { mode: 'edit'; item: Announcement };

/** Admin and Pastor write the notices members see on their Home page. */
export function AnnouncementsPage() {
  const { toast, confirm } = useFeedback();
  const list = useAsync(() => api.get<Paged<Announcement>>('/announcements', { includeExpired: true, page: 1, pageSize: 100 }), []);
  const [panel, setPanel] = useState<Panel>({ mode: 'none' });

  async function remove(a: Announcement) {
    if (!(await confirm({ title: 'Delete this announcement?', message: `"${a.title}" will no longer show to members.`, confirmLabel: 'Delete', tone: 'danger' }))) return;
    try {
      await api.del(`/announcements/${a.id}`);
      toast.success('Announcement deleted.');
      list.reload();
    } catch (err) {
      toast.error(err as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Announcements</h1>
        {panel.mode === 'none' && (
          <button type="button" className="btn btn-primary" onClick={() => setPanel({ mode: 'new' })}>
            New announcement
          </button>
        )}
      </header>
      <p className="muted">Members see these on their Home page until the day you choose, or until you delete them.</p>

      {panel.mode !== 'none' && (
        <AnnouncementForm
          key={panel.mode === 'edit' ? panel.item.id : 'new'}
          announcement={panel.mode === 'edit' ? panel.item : undefined}
          onCancel={() => setPanel({ mode: 'none' })}
          onSaved={() => {
            toast.success('Saved.');
            setPanel({ mode: 'none' });
            list.reload();
          }}
        />
      )}

      <ErrorBanner error={list.error} onRetry={list.reload} />
      {list.loading && !list.data ? (
        <Spinner />
      ) : list.data && list.data.items.length === 0 ? (
        <div className="card">
          <p className="muted">No announcements yet.</p>
        </div>
      ) : (
        <ul className="announce-list">
          {list.data?.items.map((a) => (
            <li key={a.id} className="card">
              <div className="give-row">
                <strong>{a.title}</strong>
                <span className="announce-badges">
                  {a.isPinned && <span className="badge badge-active">Pinned</span>}
                  {a.isExpired && <span className="badge badge-inactive">Expired</span>}
                </span>
              </div>
              <p className="announce-body">{a.body}</p>
              <p className="small muted">
                Posted {formatDate(a.audit.createdAt)}
                {a.audit.createdByName ? ` by ${a.audit.createdByName}` : ''}
                {a.expiresOn ? ` · shown until ${formatDate(a.expiresOn)}` : ''}
              </p>
              <div className="form-actions">
                <button type="button" className="btn btn-small" onClick={() => setPanel({ mode: 'edit', item: a })}>
                  Edit
                </button>
                <button type="button" className="btn btn-small btn-danger-outline" onClick={() => remove(a)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
