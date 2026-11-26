import { useTheme } from '../theme';
import { monogram, PRODUCT_NAME, useBranding } from './BrandingContext';

/** OVERSEER's own artwork (public/brand). Replace the PNGs there to change it. */
const WORDMARK_FOR_DARK = '/brand/wordmark-light.png';
const WORDMARK_FOR_LIGHT = '/brand/wordmark-dark.png';
const EMBLEM = '/brand/emblem.png';

/** Top of the sidebar. The sidebar is white in the Light theme and dark in every other theme. */
export function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  const { branding, logo, logoForDark } = useBranding();
  const { pref, effective } = useTheme();
  const lightSidebar = pref === 'light' || (pref === 'system' && effective === 'light');
  const name = branding?.name ?? null;
  const churchLogo = lightSidebar ? (logo ?? logoForDark) : logoForDark;

  if (churchLogo || name) {
    return (
      <div className="brand" title={collapsed ? (name ?? PRODUCT_NAME) : undefined}>
        {churchLogo ? (
          <img className="brand-logo" src={churchLogo} alt={collapsed || name ? '' : PRODUCT_NAME} />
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
        <img className="brand-wordmark" src={lightSidebar ? WORDMARK_FOR_LIGHT : WORDMARK_FOR_DARK} alt={PRODUCT_NAME} />
      )}
    </div>
  );
}

/** Brand at the left of the top bar on phones. The bar is a card, so the artwork follows the effective theme. */
export function TopbarBrand() {
  const { branding, logo, logoForDark } = useBranding();
  const { effective } = useTheme();
  const name = branding?.name ?? null;
  const churchLogo = effective === 'dark' ? logoForDark : (logo ?? logoForDark);

  if (churchLogo || name) {
    return (
      <div className="topbar-brand">
        {churchLogo ? (
          <img className="brand-logo" src={churchLogo} alt={name ? '' : PRODUCT_NAME} />
        ) : (
          <span className="brand-monogram topbar-monogram" aria-hidden="true">
            {monogram(name ?? '')}
          </span>
        )}
        {name && <span className="topbar-brand-name">{name}</span>}
      </div>
    );
  }

  return (
    <div className="topbar-brand">
      <img className="brand-wordmark" src={effective === 'dark' ? WORDMARK_FOR_DARK : WORDMARK_FOR_LIGHT} alt={PRODUCT_NAME} />
    </div>
  );
}

/** Heading block for the sign-in pages. Always OVERSEER: a church's own name and logo never appear here. */
export function AuthBrand({ subtitle, bare = false }: { subtitle?: string; bare?: boolean }) {
  const { effective } = useTheme();

  return (
    <div className="auth-brand">
      <img className="auth-wordmark" src={effective === 'dark' ? WORDMARK_FOR_DARK : WORDMARK_FOR_LIGHT} alt="" width={365} height={104} />
      {!bare && (
        <>
          <h1 className="sr-only">{PRODUCT_NAME}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </>
      )}
    </div>
  );
}
