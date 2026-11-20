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

/** Heading block for the sign-in pages: the church if there is one, otherwise OVERSEER. */
export function AuthBrand({ subtitle, bare = false }: { subtitle?: string; bare?: boolean }) {
  const { branding, logo } = useBranding();
  const { effective } = useTheme();
  const name = branding?.name ?? null;

  return (
    <div className="auth-brand">
      {logo ? (
        <img className="auth-logo" src={logo} alt="" />
      ) : name ? (
        <span className="auth-monogram" aria-hidden="true">
          {monogram(name)}
        </span>
      ) : (
        <img
          className="auth-wordmark"
          src={effective === 'dark' ? WORDMARK_FOR_DARK : WORDMARK_FOR_LIGHT}
          alt=""
          width={365}
          height={104}
        />
      )}
      {bare ? (
        name && <p className="auth-church">{name}</p>
      ) : (
        <>
          <h1 className={name ? undefined : 'sr-only'}>{name ?? PRODUCT_NAME}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </>
      )}
    </div>
  );
}

/** Small line at the foot of the sign-in pages once a church has its own branding. */
export function PoweredBy() {
  const { branding } = useBranding();
  if (!branding?.name && !branding?.hasLogo) return null;
  return (
    <p className="powered-by">
      Powered by <strong>{PRODUCT_NAME}</strong>
    </p>
  );
}
