import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { Paged, PastorNote, PastorNoteSummary, PastorNoteTag } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Icon } from '../components/Icons';
import { useFeedback } from '../feedback/FeedbackProvider';
import { useAsync } from '../hooks/useAsync';
import { formatDate, timeAgo } from '../format';
import { SERMON_TEMPLATE, nextSunday, speakingMinutes } from '../notes/template';

/** The pastor's private notepad: a list of their notes, with search, tag filter and pins. */
export function NotesPage() {
  const navigate = useNavigate();
  const { toast } = useFeedback();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [tag, setTag] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const notes = useAsync(
    () =>
      api.get<Paged<PastorNoteSummary>>('/pastor-notes', { page: 1, pageSize: 100, search: debounced || undefined, tag: tag || undefined }),
    [debounced, tag]
  );
  const tags = useAsync(() => api.get<PastorNoteTag[]>('/pastor-notes/tags'), []);

  async function create(kind: 'note' | 'sermon') {
    setBusy(true);
    try {
      const created = await api.post<PastorNote>(
        '/pastor-notes',
        kind === 'sermon'
          ? { title: 'Untitled sermon', body: SERMON_TEMPLATE, tags: ['sermon'], preachOn: nextSunday(), isPinned: false }
          : { title: '', body: '', tags: [], isPinned: false }
      );
      navigate(`/notes/${created.id}`);
    } catch (e) {
      toast.error(e as Error);
      setBusy(false);
    }
  }

  async function togglePin(n: PastorNoteSummary) {
    try {
      await api.put(`/pastor-notes/${n.id}/pinned`, { isPinned: !n.isPinned, rowVersion: n.rowVersion });
      notes.reload();
    } catch (e) {
      toast.error(e as Error);
      notes.reload();
    }
  }

  const items = notes.data?.items ?? [];
  const filtering = debounced !== '' || tag !== '';

  return (
    <>
      <header className="page-header">
        <h1>Notes</h1>
        <div className="row-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => create('sermon')}>
            Sermon outline
          </button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => create('note')}>
            New note
          </button>
        </div>
      </header>

      <p className="notes-private">
        <Icon name="shield" /> Only you can open these notes. Other users, including administrators and other pastors, cannot. They are kept
        in the church's database like other data (not end-to-end encrypted).
      </p>

      <div className="toolbar">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your notes"
          aria-label="Search your notes"
        />
      </div>

      {tags.data && tags.data.length > 0 && (
        <div className="notes-tags" role="group" aria-label="Filter by tag">
          <button type="button" className={`chip${tag === '' ? ' active' : ''}`} onClick={() => setTag('')}>
            All
          </button>
          {tags.data.map((t) => (
            <button
              key={t.tag}
              type="button"
              className={`chip${tag === t.tag ? ' active' : ''}`}
              onClick={() => setTag(tag === t.tag ? '' : t.tag)}
            >
              {t.tag} <span className="muted">{t.count}</span>
            </button>
          ))}
        </div>
      )}

      <ErrorBanner error={notes.error} onRetry={notes.reload} />
      {notes.loading && !notes.data ? (
        <Spinner />
      ) : items.length === 0 ? (
        <div className="card empty-state">
          {filtering ? 'No notes match.' : 'No notes yet. Start with a sermon outline or a blank note.'}
        </div>
      ) : (
        <ul className="notes-list">
          {items.map((n) => (
            <li key={n.id} className={`card note-card${n.isPinned ? ' pinned' : ''}`}>
              <button type="button" className="note-open" onClick={() => navigate(`/notes/${n.id}`)}>
                <strong className="note-title">{n.title}</strong>
                {n.snippet && <span className="note-snippet">{n.snippet}</span>}
                <span className="note-meta">
                  {n.preachOn && <span>For {formatDate(n.preachOn)}</span>}
                  <span>{n.wordCount} words</span>
                  {n.wordCount > 0 && (
                    <span>{speakingMinutes(n.wordCount) < 1 ? 'under a minute' : `about ${speakingMinutes(n.wordCount)} min`}</span>
                  )}
                  <span>Edited {timeAgo(n.updatedAt)}</span>
                </span>
                {n.tags.length > 0 && (
                  <span className="note-tagrow">
                    {n.tags.map((t) => (
                      <span key={t} className="tag">
                        {t}
                      </span>
                    ))}
                  </span>
                )}
              </button>
              <button
                type="button"
                className={`note-pin${n.isPinned ? ' on' : ''}`}
                aria-label={n.isPinned ? 'Unpin' : 'Pin to the top'}
                aria-pressed={n.isPinned}
                title={n.isPinned ? 'Unpin' : 'Pin to the top'}
                onClick={() => togglePin(n)}
              >
                <Icon name="pin" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
