import { useCallback, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

/** "system" follows the device; the rest are fixed palettes (the church themes are light palettes with a dark sidebar). */
export type ThemePreference = 'system' | 'light' | 'dark' | 'matte' | 'summer' | 'spring' | 'crimson';
const KEY = 'cms.theme';

/** Every value that can be applied as data-theme. Keep in step with the inline script in index.html. */
export const FIXED_THEMES = ['light', 'dark', 'matte', 'summer', 'spring', 'crimson'] as const;

function stored(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY);
    return (FIXED_THEMES as readonly string[]).includes(value ?? '') ? (value as ThemePreference) : 'system';
  } catch {
    return 'system'; // storage blocked: the choice just is not remembered
  }
}

function systemIsDark(): boolean {
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** Where on screen the change started, so the new theme can spread out from there. */
export interface Origin {
  x: number;
  y: number;
}

/** The centre of an element, for a change started by a click or tap on it. */
export function originOf(el: Element): Origin {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: () => void) => { ready: Promise<void>; finished: Promise<void> };
};

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The choice is shared by every component that calls useTheme(). It used to be per-component state, so flipping the
 * theme in one place (the toggle) left the logo in another place (sidebar, top bar) showing the old theme's artwork.
 */
let currentPref: ThemePreference = stored();
const prefListeners = new Set<() => void>();
function setCurrentPref(next: ThemePreference) {
  currentPref = next;
  prefListeners.forEach((fn) => fn());
}
function subscribePref(fn: () => void) {
  prefListeners.add(fn);
  return () => {
    prefListeners.delete(fn);
  };
}

function subscribeOs(fn: () => void) {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  query.addEventListener('change', fn);
  return () => query.removeEventListener('change', fn);
}

/** Theme preference. "system" removes the attribute so the CSS media query follows the OS live. */
export function useTheme() {
  const pref = useSyncExternalStore(subscribePref, () => currentPref);
  const osDark = useSyncExternalStore(subscribeOs, systemIsDark);

  const choose = useCallback((next: ThemePreference, origin?: Origin) => {
    const root = document.documentElement;
    const apply = () => {
      setCurrentPref(next);
      if (next === 'system') root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', next);
    };

    const doc = document as ViewTransitionDocument;
    if (origin && doc.startViewTransition && !prefersReducedMotion()) {
      // The new theme grows out of the clicked spot like a circle until it covers the page.
      const radius = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y));
      const transition = doc.startViewTransition(() => flushSync(apply));
      transition.ready
        .then(() =>
          root.animate(
            { clipPath: [`circle(0px at ${origin.x}px ${origin.y}px)`, `circle(${radius}px at ${origin.x}px ${origin.y}px)`] },
            { duration: 750, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' }
          )
        )
        .catch(() => undefined);
    } else {
      // No circle available (older browser, or the person asked for less motion): a short colour fade
      if (!prefersReducedMotion()) {
        root.classList.add('theme-fade');
        window.setTimeout(() => root.classList.remove('theme-fade'), 450);
      }
      apply();
    }
    try {
      if (next === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, next);
    } catch {
      // not persisted, still applies for this visit
    }
  }, []);

  // The church themes are light palettes, so for the light/dark switch on the sign-in pages they count as light
  const effective: 'light' | 'dark' = pref === 'system' ? (osDark ? 'dark' : 'light') : pref === 'dark' ? 'dark' : 'light';
  return { pref, effective, choose };
}
