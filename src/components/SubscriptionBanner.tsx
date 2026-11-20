import { useEntitlements } from '../entitlements/EntitlementsContext';
import { formatDate } from '../format';

/** A line at the top of the page when the subscription needs attention. Nothing at all when all is well. */
export function SubscriptionBanner() {
  const { ent } = useEntitlements();
  if (!ent) return null;

  if (ent.status === 'PastDue') {
    return (
      <div className="sub-banner sub-warn" role="status">
        Your subscription ended on {formatDate(ent.currentPeriodEnd)}. Please renew by {formatDate(ent.graceEndsAt)} to keep
        adding and changing records.
      </div>
    );
  }
  if (ent.readOnly) {
    return (
      <div className="sub-banner sub-danger" role="alert">
        {ent.status === 'Expired'
          ? 'Your subscription has ended, so OVERSEER is read-only. You can look at everything but not add or change anything.'
          : 'This church\'s subscription is not active, so OVERSEER is read-only.'}{' '}
        Contact OVERSEER to renew.
      </div>
    );
  }
  if (ent.status === 'Trial' && ent.trialEndsAt) {
    const days = Math.ceil((new Date(ent.trialEndsAt).getTime() - Date.now()) / 86_400_000);
    if (days <= 7)
      return (
        <div className="sub-banner sub-info" role="status">
          Your free trial ends in {Math.max(days, 0)} {days === 1 ? 'day' : 'days'} ({formatDate(ent.trialEndsAt)}).
        </div>
      );
  }
  return null;
}
