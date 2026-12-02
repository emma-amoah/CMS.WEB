import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PRODUCT_NAME } from '../branding/BrandingContext';
import { AuthBrand } from '../branding/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { BUSINESS } from './business';

export const LEGAL_LINKS = [
  { to: '/terms', label: 'Terms of Service' },
  { to: '/privacy', label: 'Privacy Policy' },
  { to: '/refunds', label: 'Refunds & credit' }
] as const;

/** A public page (no sign-in) that shows one legal document, with links to the others. */
export function LegalLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="legal-wrap">
      <div className="auth-theme">
        <ThemeToggle />
      </div>
      <article className="card legal-card">
        <Link to="/login" aria-label={`${PRODUCT_NAME}: back to sign in`}>
          <AuthBrand bare />
        </Link>
        <h1>{title}</h1>
        <p className="muted small">Last updated {BUSINESS.updated}</p>
        <div className="legal-body">{children}</div>
        <nav className="legal-links" aria-label="Legal documents">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.to} to={l.to}>
              {l.label}
            </Link>
          ))}
          <Link to="/login">Sign in</Link>
        </nav>
      </article>
    </div>
  );
}
