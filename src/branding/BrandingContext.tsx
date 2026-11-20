import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';

/** What /branding returns for the signed-in church. */
export interface BrandingDto {
  /** the church's own name; null until a church has set one */
  name: string | null;
  hasLogo: boolean;
  hasDarkLogo: boolean;
  /** changes whenever the logo changes, so cached images are replaced */
  version: string;
}

export const PRODUCT_NAME = 'OVERSEER';

/**
 * Church codes only matter once the API serves several churches. Until then the sign-in page
 * does not ask for one. Turn it on with VITE_MULTI_TENANT=true in .env.
 * The code only tells the API which church an account belongs to. It never changes how the sign-in page looks.
 */
export const MULTI_TENANT = import.meta.env.VITE_MULTI_TENANT === 'true';

const BRANDING_KEY = 'ov.branding';
const CODE_KEY = 'ov.churchCode';

function read<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage blocked: branding still works for this visit
  }
}

export function normaliseCode(code: string): string {
  return code.trim().toLowerCase();
}

/** The last church code typed at sign-in, so the field is filled on the next visit. */
export function getStoredChurchCode(): string {
  return MULTI_TENANT ? (read<string>(CODE_KEY) ?? '') : '';
}

export function storeChurchCode(code: string) {
  if (MULTI_TENANT) write(CODE_KEY, normaliseCode(code) || null);
}

interface BrandingContextValue {
  /** The signed-in church's own name and logo. null means OVERSEER (always on the sign-in pages and in the back office). */
  branding: BrandingDto | null;
  /** the church's own logo, when it has one */
  logo: string | null;
  /** the version made for dark backgrounds only, when one was uploaded */
  darkLogo: string | null;
  /** a version for dark backgrounds, falling back to the normal logo */
  logoForDark: string | null;
  /** re-fetch after the profile changed in Settings */
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

function setFavicon(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

/** The logo files need the sign-in token, so an <img src> cannot fetch them. They are fetched here and shown from memory. */
function useProtectedImage(path: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!path) {
      setUrl(null);
      return;
    }
    let cancelled = false;
    let made: string | null = null;
    api
      .blob(path)
      .then((blob) => {
        if (cancelled) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [path]);
  return url;
}

/**
 * Church branding applies only INSIDE the app, for a signed-in church user. The sign-in pages,
 * the back office and everything before sign-in always show OVERSEER.
 */
export function BrandingProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isChurchUser = !!user && !user.roles.includes('SuperAdmin');

  // Cached copy first, so a repeat visit shows the name straight away (only ever used while signed in)
  const [fetched, setFetched] = useState<BrandingDto | null>(() => read<BrandingDto>(BRANDING_KEY));

  const refresh = useCallback(async () => {
    if (!isChurchUser) return;
    try {
      const fresh = await api.get<BrandingDto>('/branding');
      setFetched(fresh);
      write(BRANDING_KEY, fresh);
    } catch {
      setFetched(null); // an API without branding, or a plan without it: OVERSEER
      write(BRANDING_KEY, null);
    }
  }, [isChurchUser]);

  useEffect(() => {
    if (isChurchUser) {
      void refresh();
    } else {
      write(BRANDING_KEY, null); // signed out or platform account: forget the church
    }
  }, [isChurchUser, refresh]);

  const branding = isChurchUser ? fetched : null;
  const logo = useProtectedImage(branding?.hasLogo ? `/branding/logo?v=${branding.version}` : null);
  const darkLogo = useProtectedImage(branding?.hasDarkLogo ? `/branding/logo?dark=true&v=${branding.version}` : null);
  const logoForDark = darkLogo ?? logo;

  // Browser tab: the church's name inside the app, plain OVERSEER everywhere else
  useEffect(() => {
    document.title = branding?.name ? `${branding.name} · ${PRODUCT_NAME}` : PRODUCT_NAME;
    setFavicon(logo ?? '/icons/icon-32.png');
  }, [branding?.name, logo]);

  const value = useMemo(
    () => ({ branding, logo, darkLogo, logoForDark, refresh }),
    [branding, logo, darkLogo, logoForDark, refresh]
  );
  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding(): BrandingContextValue {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding must be used inside <BrandingProvider>');
  return ctx;
}

/** "Grace Chapel International" -> "GC" */
export function monogram(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('') || '?'
  );
}
