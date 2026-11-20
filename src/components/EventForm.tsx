import { useState, type FormEvent } from 'react';
import { ApiError, api } from '../api/client';
import type { ChurchEvent, ChurchEventInput } from '../api/types';
import { nullIfEmpty } from '../format';
import { ErrorBanner } from './Feedback';
import { Field } from './Field';

interface Props {
  /** present when editing */
  event?: ChurchEvent;
  /** date to start with when creating (yyyy-MM-dd) */
  defaultDate: string;
  onSaved: (saved: ChurchEvent) => void;
  onCancel: () => void;
}

/** Create or edit one calendar event (Admin and Pastor only; the API enforces it). */
export function EventForm({ event, defaultDate, onSaved, onCancel }: Props) {
  const [title, setTitle] = useState(event?.title ?? '');
  const [date, setDate] = useState(event?.date ?? defaultDate);
  const [description, setDescription] = useState(event?.description ?? '');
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
    if (!date) {
      setError(new Error('Choose a date.'));
      return;
    }

    const input: ChurchEventInput = { title: title.trim(), date, description: nullIfEmpty(description) };
    setSaving(true);
    try {
      const saved = event
        ? await api.put<ChurchEvent>(`/events/${event.id}`, { ...input, rowVersion: event.rowVersion })
        : await api.post<ChurchEvent>('/events', input);
      onSaved(saved);
    } catch (err) {
      setError(err as Error);
      setSaving(false);
    }
  }

  return (
    <form className="form event-form" onSubmit={submit} noValidate>
      <h3>{event ? 'Edit event' : 'New event'}</h3>
      <ErrorBanner error={error} />
      {conflict && <div className="banner banner-warning">This event was changed by someone else. Cancel and open it again to see the latest.</div>}

      <Field label="Title" htmlFor="eventTitle" required errors={fieldErrors.title}>
        <input id="eventTitle" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} autoFocus />
      </Field>
      <Field label="Date" htmlFor="eventDate" required errors={fieldErrors.date}>
        <input id="eventDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
      <Field label="Details" htmlFor="eventDescription" hint="Optional" errors={fieldErrors.description}>
        <textarea id="eventDescription" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />
      </Field>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving...' : event ? 'Save event' : 'Add event'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
