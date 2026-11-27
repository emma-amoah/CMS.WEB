import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import type { Member } from '../api/types';
import { makeThumbnail } from '../utils/thumbnail';

/** Fired by the photo uploader after the signed-in user's own photo changes. */
export const MY_PHOTO_CHANGED = 'cms:my-photo-changed';

/**
 * The signed-in user's profile picture as a small thumbnail (object URL), or null when
 * they have none, are not linked to a member (the back office), or it cannot be loaded.
 */
export function useMyPhoto(): string | null {
  const { user } = useAuth();
  const userId = user?.id;
  const hasMember = !!user && !user.roles.includes('SuperAdmin');

  const [url, setUrl] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const onChanged = () => setVersion((v) => v + 1);
    window.addEventListener(MY_PHOTO_CHANGED, onChanged);
    return () => window.removeEventListener(MY_PHOTO_CHANGED, onChanged);
  }, []);

  useEffect(() => {
    if (!userId || !hasMember) {
      setUrl(null);
      return;
    }

    let cancelled = false;
    let made: string | null = null;

    (async () => {
      try {
        const me = await api.get<Pick<Member, 'hasPhoto'>>('/members/me');
        if (!me.hasPhoto) {
          if (!cancelled) setUrl(null);
          return;
        }
        const thumb = await makeThumbnail(await api.blob('/members/me/photo'));
        if (cancelled) return;
        made = URL.createObjectURL(thumb);
        setUrl(made);
      } catch {
        if (!cancelled) setUrl(null); // initials are shown instead
      }
    })();

    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [userId, hasMember, version]);

  return url;
}
