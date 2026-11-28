import type { AuthResponse } from './types';

// All calls go to {base}/api/v1. In development base is empty and Vite proxies /api to the API.
const BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
export const API_ROOT = `${BASE}/api/v1`;

const REFRESH_KEY = 'cms.refreshToken';

// ---------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------

/** An error response from the API (RFC 7807 ProblemDetails, or a validation problem). */
export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  /** Validation messages per field, keys normalised to camelCase ("FirstName" -> "firstName"). */
  readonly fieldErrors: Record<string, string[]>;
  readonly traceId?: string;

  constructor(
    status: number,
    title: string,
    detail: string,
    fieldErrors: Record<string, string[]> = {},
    traceId?: string
  ) {
    super(detail || title);
    this.name = 'ApiError';
    this.status = status;
    this.title = title;
    this.fieldErrors = fieldErrors;
    this.traceId = traceId;
  }
}

function normaliseKey(key: string): string {
  const k = key.replace(/^\$\./, '').split('.').pop() ?? key;
  return k.length > 0 ? k[0].toLowerCase() + k.slice(1) : k;
}

async function toApiError(res: Response): Promise<ApiError> {
  let title = res.statusText || 'Request failed';
  let detail = '';
  let fieldErrors: Record<string, string[]> = {};
  let traceId: string | undefined;

  try {
    const body = await res.json();
    if (typeof body.title === 'string') title = body.title;
    if (typeof body.detail === 'string') detail = body.detail;
    if (typeof body.traceId === 'string') traceId = body.traceId;
    if (body.errors && typeof body.errors === 'object') {
      fieldErrors = {};
      for (const [key, messages] of Object.entries(body.errors as Record<string, string[]>)) {
        fieldErrors[normaliseKey(key)] = messages;
      }
    }
  } catch {
    // the body was empty or not JSON; keep the defaults
  }

  if (!detail) {
    if (res.status === 401) detail = 'You are not signed in.';
    else if (res.status === 403) detail = 'You do not have permission to do that.';
    else if (res.status === 404) detail = 'That record was not found.';
    else if (res.status === 429) detail = 'Too many attempts. Please wait a moment and try again.';
    else detail = title;
  }

  return new ApiError(res.status, title, detail, fieldErrors, traceId);
}

// ---------------------------------------------------------------------------------------------
// Session tokens
//
// The access token (15 minutes) lives only in memory. The refresh token is kept in localStorage so a
// page reload does not log the user out. Trade-off: anything running in the page (for example an XSS
// bug) could read it. The API returns tokens in the response body, so httpOnly cookies are not an
// option without changing the API.
// ---------------------------------------------------------------------------------------------

let accessToken: string | null = null;
let sessionExpiredHandler: (() => void) | null = null;
let refreshing: Promise<AuthResponse | null> | null = null;
// Set when the API answered 403 pin_required: the session is alive but needs the PIN
let pinRequired = false;
let lockedHandler: (() => void) | null = null;

function readRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

function writeRefreshToken(token: string | null) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    // storage unavailable (private window): the session simply will not survive a reload
  }
}

export function hasStoredSession(): boolean {
  return readRefreshToken() !== null;
}

export function getRefreshToken(): string | null {
  return readRefreshToken();
}

export function applyAuth(auth: AuthResponse) {
  accessToken = auth.accessToken;
  writeRefreshToken(auth.refreshToken);
}

export function clearSession() {
  accessToken = null;
  pinRequired = false;
  writeRefreshToken(null);
}

/** Forgets the in-memory access token but keeps the refresh token, so the PIN can continue the session. */
export function dropAccessToken() {
  accessToken = null;
}

/** true when the last renewal was refused because the PIN is needed */
export function isPinRequired(): boolean {
  return pinRequired;
}

export function clearPinRequired() {
  pinRequired = false;
}

/** Called when a request fails because the session needs the PIN. */
export function setLockedHandler(handler: (() => void) | null) {
  lockedHandler = handler;
}

/** Called when a request fails with 401 and the session could not be renewed. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

/** Exchanges the stored refresh token for new tokens. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthResponse | null> {
  if (!refreshing) {
    refreshing = doRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function readCode(res: Response): Promise<string | null> {
  try {
    const body = await res.json();
    return typeof body.code === 'string' ? body.code : null;
  } catch {
    return null;
  }
}

async function doRefresh(): Promise<AuthResponse | null> {
  const refreshToken = readRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_ROOT}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    });

    if (!res.ok) {
      if (res.status === 403 && (await readCode(res)) === 'pin_required') {
        // keep the refresh token: unlocking with the PIN continues this same session
        pinRequired = true;
        accessToken = null;
        return null;
      }
      clearSession();
      return null;
    }

    pinRequired = false;
    const auth = (await res.json()) as AuthResponse;
    applyAuth(auth);
    return auth;
  } catch {
    // network problem: keep the stored token so a later attempt can still work
    return null;
  }
}

// ---------------------------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------------------------

type QueryValue = string | number | boolean | null | undefined;

interface RequestOptions {
  method?: string;
  body?: unknown;
  form?: FormData;
  query?: Record<string, QueryValue>;
  /** false for login / register so a wrong password is not treated as an expired session */
  auth?: boolean;
}

function buildQuery(query?: Record<string, QueryValue>): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.auth !== false && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  return fetch(`${API_ROOT}${path}${buildQuery(options.query)}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined)
  });
}

async function request(path: string, options: RequestOptions = {}): Promise<Response> {
  let res: Response;
  try {
    res = await send(path, options);
  } catch {
    throw new ApiError(0, 'Network error', 'Could not reach the server. Check that the API is running.');
  }

  // Expired access token: renew once and repeat the request
  if (res.status === 401 && options.auth !== false) {
    const renewed = await refreshSession();
    if (renewed) {
      res = await send(path, options);
    } else if (pinRequired) {
      lockedHandler?.();
    } else {
      sessionExpiredHandler?.();
    }
  }

  if (!res.ok) throw await toApiError(res);
  return res;
}

async function json<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const res = await request(path, options);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>) => json<T>(path, { query }),
  post: <T>(path: string, body?: unknown, auth = true) =>
    json<T>(path, { method: 'POST', body: body ?? {}, auth }),
  put: <T>(path: string, body?: unknown) => json<T>(path, { method: 'PUT', body: body ?? {} }),
  del: <T = void>(path: string, body?: unknown) =>
    json<T>(path, { method: 'DELETE', body }),
  upload: <T = void>(path: string, form: FormData) => json<T>(path, { method: 'POST', form }),
  /** For files such as photos: the endpoint needs the token, so an <img src> cannot call it directly. */
  blob: async (path: string): Promise<Blob> => (await request(path)).blob()
};
