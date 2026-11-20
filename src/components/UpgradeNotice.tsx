import { PRODUCT_NAME } from '../branding/BrandingContext';

/** Shown in place of a feature the church's plan does not include. */
export function UpgradeNotice({ feature, planName }: { feature: string; planName?: string }) {
  return (
    <div className="upgrade-notice" role="note">
      <strong>{feature} is not part of your {planName ? `${planName} ` : ''}plan.</strong>
      <span className="muted">
        {' '}
        Contact {PRODUCT_NAME} to upgrade, and it will be switched on straight away.
      </span>
    </div>
  );
}
