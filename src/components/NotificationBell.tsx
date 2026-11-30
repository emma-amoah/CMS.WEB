import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { AppNotification, Paged } from '../api/types';
import { timeAgo } from '../format';
import { Icon } from './Icons';
import { PushToggle } from './PushToggle';

const POLL_MS = 60_000;
const LIST_SIZE = 30;

/**
 * The bell in the top bar: an unread badge, and a list of the person's notifications.
 * The count is asked for every minute while the tab is visible, and again when the tab is focused.
 * Push notifications will be added on top of this later; the list and badge stay the same.
 */
export function NotificationBell() {
  const navigate = useNavigate();
  const location = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[] | null>(null);
  const [failed, setFailed] = useState(false);

  const refreshCount = useCallback(() => {
    api
      .get<{ count: number }>('/notifications/unread-count')
      .then((r) => setCount(r.count))
      .catch(() => undefined); // a missed poll is not worth an error message
  }, []);

  const loadList = useCallback(() => {
    setFailed(false);
    api
      .get<Paged<AppNotification>>('/notifications', { page: 1, pageSize: LIST_SIZE })
      .then((r) => setItems(r.items))
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    refreshCount();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshCount();
    }, POLL_MS);
    window.addEventListener('focus', refreshCount);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshCount);
    };
  }, [refreshCount]);

  // The number on the app's icon, for the installed app (other browsers ignore this)
  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    (count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.())?.catch(() => undefined);
  }, [count]);

  // Opening the list loads it fresh
  useEffect(() => {
    if (open) loadList();
  }, [open, loadList]);

  // Going to another page closes the list
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onDown);
    };
  }, [open]);

  function openItem(n: AppNotification) {
    if (!n.isRead) {
      // Shown as read at once; the server catches up behind it
      setItems((list) => list?.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) ?? null);
      setCount((c) => Math.max(0, c - 1));
      api.post(`/notifications/${n.id}/read`).catch(refreshCount);
    }
    setOpen(false);
    if (n.link) navigate(n.link);
  }

  function markAllRead() {
    setItems((list) => list?.map((x) => ({ ...x, isRead: true })) ?? null);
    setCount(0);
    api.post('/notifications/read-all').catch(refreshCount);
  }

  const label = count > 0 ? `Notifications, ${count} unread` : 'Notifications';

  return (
    <div className="bell" ref={root}>
      <button
        type="button"
        className="bell-btn"
        aria-label={label}
        title="Notifications"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="bell" />
        {count > 0 && <span className="bell-badge">{count > 99 ? '99+' : count}</span>}
      </button>

      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {count > 0 && (
              <button type="button" className="bell-readall" onClick={markAllRead}>
                <Icon name="check" /> Mark all read
              </button>
            )}
          </div>

          {failed ? (
            <div className="bell-empty">
              Could not load them.{' '}
              <button type="button" className="bell-readall" onClick={loadList}>
                Try again
              </button>
            </div>
          ) : items === null ? (
            <div className="bell-empty">Loading...</div>
          ) : items.length === 0 ? (
            <div className="bell-empty">You are all caught up.</div>
          ) : (
            <ul className="bell-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`bell-item${n.isRead ? '' : ' unread'}`} onClick={() => openItem(n)}>
                    <span className="bell-dot" aria-hidden="true" />
                    <span className="bell-text">
                      <span className="bell-title">{n.title}</span>
                      <span className="bell-body">{n.body}</span>
                      <span className="bell-time">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <PushToggle compact />
        </div>
      )}
    </div>
  );
}
