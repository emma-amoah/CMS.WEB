/** OVERSEER is the only brand: churches do not set their own name or logo. */
export const PRODUCT_NAME = 'Overseer';

/**
 * Church codes only matter once the API serves several churches. Until then the sign-in page
 * does not ask for one. Turn it on with VITE_MULTI_TENANT=true in .env.
 * The code only tells the API which church an account belongs to. It never changes how the sign-in page looks.
 */
export const MULTI_TENANT = import.meta.env.VITE_MULTI_TENANT === 'true';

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
    // storage blocked: the code just is not remembered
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
