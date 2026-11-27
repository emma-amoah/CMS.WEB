import type { ReactNode } from 'react';

type Name = 'church' | 'mail' | 'lock' | 'eye' | 'eyeOff' | 'arrow';

const PATHS: Record<Name, ReactNode> = {
  church: (
    <>
      <path d="M12 3v4M10 5h4" />
      <path d="M5 21V12l7-5 7 5v9z" />
      <path d="M10 21v-4a2 2 0 0 1 4 0v4" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m3.5 7 8.5 6 8.5-6" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10.5" width="16" height="10" rx="3" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M2 12s3.6-7 10-7c2 0 3.7.7 5.2 1.7M22 12s-3.6 7-10 7c-2 0-3.7-.7-5.2-1.7" />
      <path d="m3 3 18 18" />
    </>
  ),
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />
};

/** Small outline icons for the sign-in page, drawn in the current text colour. */
export function LoginIcon({ name }: { name: Name }) {
  return (
    <svg className="lg-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name]}
    </svg>
  );
}
