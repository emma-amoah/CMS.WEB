import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import type { Announcement, AnnouncementInput } from '../api/types';
import { ErrorBanner } from './Feedback';
import { Field } from './Field';

interface Props {
  /** present when editing */
  announcement?: Announcement;
  onSaved: (saved: Announcement) => void;
  onCancel: () => void;
}

/** Write or edit one announcement (Admin and Pastor only; the API enforces it). */
export function AnnouncementForm({ announcement, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(announcement?.title ?? '');
  const [body, setBody] = useState(announcement?.body ?? '');
  const [pinned, setPinned] = useState(announcement?.isPinned ?? false);
  const [expiresOn, setExpiresOn] = useState(announcement?.expiresOn ?? '');
  const [error, setError] = useState<Error | null>(null);
  const [saving, setSaving] = useState(false);

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const conflict = error instanceof ApiError && error.status === 409;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError(new Error('Enter a title (at least 2 characters).'));
      return;
    }
    if (body.trim().length < 2) {
      setError(new Error('Write the announcement.'));
      return;
    }

    const input: AnnouncementInput = { title: title.trim(), body: body.trim(), isPinned: pinned, expiresOn: expiresOn || null };
    setSaving(true);
    try {
      const saved = announcement
        ? await api.put<Announcement>(`/announcements/${announcement.id}`, { ...input, rowVersion: announcement.rowVersion })
        : await api.post<Announcement>('/announcements', input);
      onSaved(saved);
    } catch (err) {
      setError(err as Error);
      setSaving(false);
    }
  }

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <h2>{announcement ? 'Edit announcement' : 'New announcement'}</h2>
      <ErrorBanner error={error} />
      {conflict && <div className="banner banner-warning">This announcement was changed by someone else. Cancel and open it again to see the latest.</div>}

      <Field label="Title" htmlFor="annTitle" required errors={fieldErrors.title}>
        <input id="annTitle" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} autoFocus />
      </Field>
      <Field label="Announcement" htmlFor="annBody" required errors={fieldErrors.body}>
        <textarea id="annBody" rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} />
      </Field>
      <Field label="Show until" htmlFor="annExpires" hint="Optional. Members see it through this day. Leave empty to keep it until you remove it." errors={fieldErrors.expiresOn}>
        <input id="annExpires" type="date" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
      </Field>
      <label className="check-row">
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /> Pin to the top
      </label>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : announcement ? 'Save' : 'Post'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
