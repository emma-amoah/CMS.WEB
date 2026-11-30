import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { PlatformSms } from '../api/platformTypes';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Panel } from '../components/StatCard';
import { useAsync } from '../hooks/useAsync';

const NUMBER = new Intl.NumberFormat('en-GH');

/** What is left with the SMS provider, and how many texts each church has used this month. */
export function SmsUsagePanel() {
  const { data, error, loading, reload } = useAsync(() => api.get<PlatformSms>('/platform/sms'), []);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorBanner error={error} onRetry={reload} />;
  if (!data) return null;

  return (
    <>
      {data.isLow && data.providerBalance !== null && (
        <div className="banner banner-warning" role="alert">
          <span>
            <strong>Text credit is running low:</strong> {NUMBER.format(data.providerBalance)} left (warning at{' '}
            {NUMBER.format(data.lowBalanceWarning)}). Top up the SMS provider account before churches' texts start failing.{' '}
            <Link to="/platform/sms">Change the warning level</Link>.
          </span>
        </div>
      )}

      <Panel
        title="Texts this month"
        action={
          <button type="button" className="btn btn-small" onClick={reload}>
            Refresh
          </button>
        }
        className="dash-card-gap"
      >
        <p className="small muted">
          {data.providerBalance !== null ? (
            <>
              Provider credit left: <strong>{NUMBER.format(data.providerBalance)}</strong>
              {data.providerBonus ? ` (+ ${NUMBER.format(data.providerBonus)} bonus)` : ''}.{' '}
            </>
          ) : (
            <>Provider credit unknown{data.balanceError ? `: ${data.balanceError}` : ''}. </>
          )}
          Churches used {NUMBER.format(data.totalUsedThisMonth)} message parts so far this month.
        </p>

        {data.churches.length === 0 ? (
          <p className="muted">No churches yet.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Church</th>
                  <th>Plan</th>
                  <th>Sender</th>
                  <th>Used</th>
                  <th>Limit</th>
                </tr>
              </thead>
              <tbody>
                {data.churches.map((c) => {
                  const over = c.limit !== null && c.used >= c.limit;
                  const near = c.limit !== null && !over && c.used >= c.limit * 0.8;
                  return (
                    <tr key={c.id}>
                      <td>
                        <Link to={`/platform/churches/${c.id}`}>{c.name}</Link>
                      </td>
                      <td>{c.planName}</td>
                      <td>{c.senderId ?? <span className="muted">Shared default</span>}</td>
                      <td>
                        <strong>{NUMBER.format(c.used)}</strong>
                        {over && (
                          <span className="badge badge-error" style={{ marginLeft: '0.5rem' }}>
                            Limit reached
                          </span>
                        )}
                        {near && (
                          <span className="badge badge-visitor" style={{ marginLeft: '0.5rem' }}>
                            Nearly
                          </span>
                        )}
                      </td>
                      <td>{c.limit === null ? <span className="muted">No limit</span> : NUMBER.format(c.limit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
