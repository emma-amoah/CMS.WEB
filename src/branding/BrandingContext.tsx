import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { API_ROOT } from '../api/client';

/** What the public /branding endpoint returns. */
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

export function logoUrl(b: BrandingDto, code: string | null, dark = false): string {
  const params = new URLSearchParams({ v: b.version });
  if (dark) params.set('dark', 'true');
  if (code) params.set('code', code);
  return `${API_ROOT}/branding/logo?${params}`;
}

interface BrandingContextValue {
  /** null while using the OVERSEER default */
  branding: BrandingDto | null;
  churchCode: string | null;
  setChurchCode: (code: string | null) => void;
  /** the church's own logo, when it has one */
  logo: string | null;
  /** a version made for dark backgrounds, falling back to the normal logo */
  logoForDark: string | null;
  /** re-fetch after the profile changed in Settings */
  refresh: () => Promise<void>;
}

const BrandingContext = createContext<BrandingContextValue | null>(null);

async function fetchBranding(code: string | null): Promise<BrandingDto | null> {
  const query = code ? `?code=${encodeURIComponent(code)}` : '';
  try {
    const res = await fetch(`${API_ROOT}/branding${query}`);
    if (!res.ok) return null; // unknown church, or an API without branding yet: fall back to OVERSEER
    return (await res.json()) as BrandingDto;
  } catch {
    return null;
  }
}

function setFavicon(href: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  // Cached copy first, so a repeat visit shows the right name and logo straight away
  const [branding, setBranding] = useState<BrandingDto | null>(() => read<BrandingDto>(BRANDING_KEY));
  const [churchCode, setCode] = useState<string | null>(() => (MULTI_TENANT ? read<string>(CODE_KEY) : null));

  const refresh = useCallback(async () => {
    const fresh = await fetchBranding(churchCode);
    setBranding(fresh);
    write(BRANDING_KEY, fresh);
  }, [churchCode]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setChurchCode = useCallback((code: string | null) => {
    const clean = code ? normaliseCode(code) : null;
    setCode(clean || null);
    write(CODE_KEY, clean || null);
  }, []);

  const logo = branding?.hasLogo ? logoUrl(branding, churchCode) : null;
  const logoForDark = branding?.hasDarkLogo ? logoUrl(branding, churchCode, true) : logo;

  // Browser tab: the church's name, with the product after it
  useEffect(() => {
    document.title = branding?.name ? `${branding.name} · ${PRODUCT_NAME}` : PRODUCT_NAME;
    setFavicon(logo ?? '/icons/icon-32.png');
  }, [branding?.name, logo]);

  const value = useMemo(
    () => ({ branding, churchCode, setChurchCode, logo, logoForDark, refresh }),
    [branding, churchCode, setChurchCode, logo, logoForDark, refresh]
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
