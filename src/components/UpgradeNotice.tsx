import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { P } from '../auth/permissions';

/** Shown in place of a feature the church's plan does not include. */
export function UpgradeNotice({ feature, planName }: { feature: string; planName?: string }) {
  const { can } = useAuth();
  return (
    <div className="upgrade-notice" role="note">
      <strong>{feature} is not part of your {planName ? `${planName} ` : ''}plan.</strong>
      <span className="muted">
        {' '}
        {can(P.churchProfile) ? (
          <Link to="/settings?tab=plans">Ask for another plan</Link>
        ) : (
          'Ask your church administrator to change the plan.'
        )}
      </span>
    </div>
  );
}
