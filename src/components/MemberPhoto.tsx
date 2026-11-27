import { useEffect, useRef, useState } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { api } from '../api/client';
import { MY_PHOTO_CHANGED } from '../hooks/useMyPhoto';
import { ErrorBanner } from './Feedback';

interface MemberPhotoProps {
  /** "/members/{id}" for staff or "/members/me" for the signed-in member */
  basePath: string;
  name: string;
  hasPhoto: boolean;
  canEdit: boolean;
  /** called after an upload or removal so the parent can reload the member (hasPhoto changes) */
  onChanged: () => void;
}

const MAX_BYTES = 2 * 1024 * 1024;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export function MemberPhoto({ basePath, name, hasPhoto, canEdit, onChanged }: MemberPhotoProps) {
  const { toast, confirm } = useFeedback();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);

  // The photo endpoint needs the Authorization header, so it is fetched as a blob and shown from an object URL
  useEffect(() => {
    if (!hasPhoto) {
      setUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    api
      .blob(`${basePath}/photo`)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [basePath, hasPhoto, version]);

  // the avatar in the top bar shows the signed-in user's own photo
  function announce() {
    if (basePath === '/members/me') window.dispatchEvent(new Event(MY_PHOTO_CHANGED));
  }

  async function upload(file: File) {
    setError(null);

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setError(new Error('Choose a JPEG or PNG image.'));
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(new Error('The photo must be 2 MB or smaller.'));
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.append('file', file);
      await api.upload(`${basePath}/photo`, form);
      setVersion((v) => v + 1);
      toast.success('Photo saved.');
      announce();
      onChanged();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function remove() {
    if (!(await confirm({ title: 'Remove this photo?', message: 'The photo will be deleted.', confirmLabel: 'Remove photo', tone: 'danger' }))) return;
    setError(null);
    setBusy(true);
    try {
      await api.del(`${basePath}/photo`);
      toast.success('Photo removed.');
      announce();
      onChanged();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="photo-block">
      {url ? (
        <img className="avatar avatar-large" src={url} alt={`Photo of ${name}`} />
      ) : (
        <div className="avatar avatar-large avatar-fallback" aria-hidden="true">
          {initials(name) || '?'}
        </div>
      )}

      {canEdit && (
        <div className="photo-actions">
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <button type="button" className="btn btn-small" disabled={busy} onClick={() => fileInput.current?.click()}>
            {hasPhoto ? 'Change photo' : 'Upload photo'}
          </button>
          {hasPhoto && (
            <button type="button" className="btn btn-small btn-danger-outline" disabled={busy} onClick={remove}>
              Remove
            </button>
          )}
        </div>
      )}

      <ErrorBanner error={error} />
    </div>
  );
}
