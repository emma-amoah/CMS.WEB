import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { ActivitySummary } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { formatDateTime } from '../format';
import { useAsync } from '../hooks/useAsync';

/** The last days of one church at a glance: how busy, how many errors, and which endpoints keep failing. */
export function ActivitySummaryPanel({ tenantId, linkToLog = false }: { tenantId: string; linkToLog?: boolean }) {
  const { data, error, loading, reload } = useAsync(() => api.get<ActivitySummary>('/platform/activity/summary', { tenantId }), [tenantId]);

  if (error && !data) return <ErrorBanner error={error} onRetry={reload} />;
  if (loading && !data) return <Spinner />;
  if (!data) return null;
  const peak = Math.max(1, ...data.days.map((d) => d.total));

  return (
    <section className="dash-card panel dash-card-gap">
      <div className="panel-head">
        <h2>Last {data.retentionDays} days</h2>
        {linkToLog && (
          <Link to={`/platform/activity?church=${tenantId}`} className="btn btn-small">
            Open activity log
          </Link>
        )}
      </div>

      <div className="stat-grid">
        <div>
          <div className="stat-label">Recorded actions</div>
          <div className="stat-value">{data.total}</div>
        </div>
        <div>
          <div className="stat-label">Errors</div>
          <div className="stat-value">{data.errors}</div>
        </div>
        <div>
          <div className="stat-label">Warnings</div>
          <div className="stat-value">{data.warnings}</div>
        </div>
        <div>
          <div className="stat-label">Failed sign-ins</div>
          <div className="stat-value">{data.failedSignIns}</div>
        </div>
      </div>
      <p className="muted small">{data.lastActivityAt ? `Last activity ${formatDateTime(data.lastActivityAt)}` : 'No activity recorded in this period.'}</p>

      <div className="activity-days" role="img" aria-label="Actions per day">
        {data.days.map((d) => (
          <div key={d.date} className="activity-day" title={`${d.date.slice(0, 10)}: ${d.total} actions, ${d.errors} errors`}>
            <div className="activity-bar-wrap">
              <div className={`activity-bar${d.errors > 0 ? ' has-errors' : ''}`} style={{ height: `${Math.max(4, (d.total / peak) * 100)}%` }} />
            </div>
            <span className="small muted">{new Date(`${d.date.slice(0, 10)}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
          </div>
        ))}
      </div>

      {data.troubleSpots.length > 0 && (
        <>
          <h3>Failing most</h3>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Where</th>
                  <th>Failures</th>
                  <th>Server errors</th>
                  <th>Last</th>
                  <th>Support code</th>
                </tr>
              </thead>
              <tbody>
                {data.troubleSpots.map((s) => (
                  <tr key={s.route}>
                    <td className="mono">{s.route.replace(/^api\/v\{version:apiVersion\}/, '')}</td>
                    <td>{s.failures}</td>
                    <td>{s.serverErrors}</td>
                    <td className="nowrap">{formatDateTime(s.lastAt)}</td>
                    <td>
                      {s.lastTraceId ? (
                        <Link className="mono" to={`/platform/activity?church=${tenantId}&trace=${encodeURIComponent(s.lastTraceId)}`}>
                          {s.lastTraceId}
                        </Link>
                      ) : (
                        ''
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
