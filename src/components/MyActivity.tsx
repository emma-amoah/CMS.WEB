import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { MyAttendance, MyMinistry, Paged } from '../api/types';
import { useAsync } from '../hooks/useAsync';
import { formatDate, humanize } from '../format';
import { ErrorBanner, Spinner } from './Feedback';

/** The signed-in person's ministries and recent attendance, shown on "My profile". */
export function MyActivity() {
  const ministries = useAsync(() => api.get<MyMinistry[]>('/ministries/mine'), []);
  const attendance = useAsync(() => api.get<Paged<MyAttendance>>('/gatherings/mine', { pageSize: 10 }), []);

  return (
    <div className="activity-grid">
      <div className="card">
        <h2>My ministries</h2>
        <ErrorBanner error={ministries.error} onRetry={ministries.reload} />
        {ministries.loading && !ministries.data ? (
          <Spinner />
        ) : (
          <ul className="plain-list">
            {ministries.data?.length === 0 && <li className="muted">You are not part of a ministry or group yet.</li>}
            {ministries.data?.map((m) => (
              <li key={m.ministryId}>
                <Link to={`/ministries/${m.ministryId}`}>{m.ministryName}</Link>{' '}
                <span className="muted small">
                  {m.kind === 'SpecialGroup' ? 'Special group · ' : ''}{m.role} · since {formatDate(m.joinedOn)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="card">
        <h2>Recent attendance</h2>
        <ErrorBanner error={attendance.error} onRetry={attendance.reload} />
        {attendance.loading && !attendance.data ? (
          <Spinner />
        ) : (
          <ul className="plain-list">
            {attendance.data?.items.length === 0 && <li className="muted">No attendance recorded yet.</li>}
            {attendance.data?.items.map((a) => (
              <li key={a.gatheringId}>
                {a.title} <span className="muted small">{humanize(a.type)} · {formatDate(a.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
