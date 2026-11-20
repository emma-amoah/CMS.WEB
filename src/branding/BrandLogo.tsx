import { useTheme } from '../theme';
import { monogram, PRODUCT_NAME, useBranding } from './BrandingContext';

/** OVERSEER's own artwork (public/brand). Replace the PNGs there to change it. */
const WORDMARK_FOR_DARK = '/brand/wordmark-light.png';
const WORDMARK_FOR_LIGHT = '/brand/wordmark-dark.png';
const EMBLEM = '/brand/emblem.png';

/** Top of the sidebar. The sidebar is dark in every theme. */
export function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  const { branding, logoForDark } = useBranding();
  const name = branding?.name ?? null;

  if (logoForDark || name) {
    return (
      <div className="brand" title={collapsed ? (name ?? PRODUCT_NAME) : undefined}>
        {logoForDark ? (
          <img className="brand-logo" src={logoForDark} alt={collapsed || name ? '' : PRODUCT_NAME} />
        ) : (
          <span className="brand-monogram" aria-hidden="true">
            {monogram(name ?? '')}
          </span>
        )}
        {name && <span className="label brand-name">{name}</span>}
      </div>
    );
  }

  return (
    <div className="brand" title={collapsed ? PRODUCT_NAME : undefined}>
      {collapsed ? (
        <img className="brand-emblem" src={EMBLEM} alt={PRODUCT_NAME} />
      ) : (
        <img className="brand-wordmark" src={WORDMARK_FOR_DARK} alt={PRODUCT_NAME} />
      )}
    </div>
  );
}

/** Heading block for the sign-in pages. Always OVERSEER: a church's own name and logo never appear here. */
export function AuthBrand({ subtitle, bare = false }: { subtitle?: string; bare?: boolean }) {
  const { effective } = useTheme();

  return (
    <div className="auth-brand">
      <img
        className="auth-wordmark"
        src={effective === 'dark' ? WORDMARK_FOR_DARK : WORDMARK_FOR_LIGHT}
        alt=""
        width={365}
        height={104}
      />
      {!bare && (
        <>
          <h1 className="sr-only">{PRODUCT_NAME}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </>
      )}
    </div>
  );
}
