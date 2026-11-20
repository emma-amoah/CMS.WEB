import { STATUS_LABEL, type EffectiveStatus } from '../api/platformTypes';

export function StatusBadge({ status }: { status: EffectiveStatus }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{STATUS_LABEL[status] ?? status}</span>;
}
