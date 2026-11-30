import { api } from './api/client';

/**
 * Phone and browser alerts for this device.
 *  unsupported   the browser cannot do it
 *  needs-install iPhone and iPad only allow it once Overseer is added to the Home Screen
 *  unavailable   the server has no push keys yet
 *  blocked       the person refused in the browser; only the browser's site settings can undo that
 */
export type PushState = 'unsupported' | 'needs-install' | 'unavailable' | 'blocked' | 'off' | 'on';

interface PushConfig {
  enabled: boolean;
  publicKey: string | null;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isInstalled(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches || nav.standalone === true;
}

function supported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function pushState(): Promise<PushState> {
  if (!supported()) return isIos() && !isInstalled() ? 'needs-install' : 'unsupported';
  try {
    const config = await api.get<PushConfig>('/push/config');
    if (!config.enabled) return 'unavailable';
  } catch {
    return 'unavailable';
  }
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64Url.length / 4) * 4, '=');
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

/** Must be called from a tap: browsers only show the permission question after a user action. */
export async function enablePush(): Promise<void> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error("Alerts were not allowed. You can allow them in your browser's settings for this site.");

  const config = await api.get<PushConfig>('/push/config');
  if (!config.enabled || !config.publicKey) throw new Error('Alerts are not set up on the server yet.');

  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(config.publicKey) });
  }
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) throw new Error('This browser gave an incomplete alert address. Try again.');
  await api.post('/push/subscribe', { endpoint: json.endpoint, p256dh: json.keys.p256dh, auth: json.keys.auth });
}

/** Stops alerts on this device. Also used when signing out, so the next person on a shared phone does not get this person's alerts. */
export async function disablePush(): Promise<void> {
  if (!supported()) return;
  const reg = await navigator.serviceWorker.getRegistration('/');
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  await api.post('/push/unsubscribe', { endpoint });
}
