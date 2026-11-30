import { useCallback, useEffect, useState } from 'react';
import { disablePush, enablePush, pushState, type PushState } from '../push';
import { useFeedback } from '../feedback/FeedbackProvider';

const NOTE: Record<PushState, string> = {
  unsupported: 'This browser cannot show alerts.',
  'needs-install':
    'On iPhone and iPad, first add Overseer to your Home Screen (Share, then Add to Home Screen), open it from there, and come back here.',
  unavailable: 'Alerts are not set up on the server yet.',
  blocked: 'Alerts are blocked for this site. Allow notifications in your browser or phone settings, then come back here.',
  off: 'Get an alert on this device for new announcements, gifts and groups, even when Overseer is closed.',
  on: 'Alerts are on for this device.'
};

/** Turn alerts on or off for the browser or app being used right now (each device is separate). */
export function PushToggle({ compact = false }: { compact?: boolean }) {
  const { toast } = useFeedback();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    pushState()
      .then(setState)
      .catch(() => setState('unsupported'));
  }, []);
  useEffect(refresh, [refresh]);

  if (state === null) return null;
  // In small spaces only show it when there is something to do
  if (compact && state !== 'off') return null;

  async function toggle() {
    setBusy(true);
    try {
      if (state === 'on') await disablePush();
      else await enablePush();
    } catch (e) {
      toast.error(e as Error);
    } finally {
      setBusy(false);
      refresh();
    }
  }

  const actionable = state === 'on' || state === 'off';
  return (
    <div className={compact ? 'push-compact' : 'push-row'}>
      <span className={compact ? 'small' : ''}>{compact ? 'Get alerts on this device' : NOTE[state]}</span>
      {actionable && (
        <button type="button" className={`btn btn-small${state === 'off' ? ' btn-primary' : ''}`} disabled={busy} onClick={toggle}>
          {state === 'on' ? 'Turn off' : 'Turn on'}
        </button>
      )}
    </div>
  );
}
