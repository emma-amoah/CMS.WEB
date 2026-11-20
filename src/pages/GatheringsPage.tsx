import { useState } from 'react';
import { useFeedback } from '../feedback/FeedbackProvider';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { GATHERING_TYPES, type Gathering, type Paged } from '../api/types';
import { ErrorBanner, Spinner } from '../components/Feedback';
import { Pagination } from '../components/Pagination';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatTime, humanize } from '../format';

const PAGE_SIZE = 20;

export function GatheringsPage() {
  const { toast, confirm } = useFeedback();
  const [type, setType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const { data, error, loading, reload } = useAsync(
    () =>
      api.get<Paged<Gathering>>('/gatherings', {
        page,
        pageSize: PAGE_SIZE,
        type: type || undefined,
        from: from || undefined,
        to: to || undefined
      }),
    [page, type, from, to]
  );

  async function remove(g: Gathering) {
    if (!(await confirm({ title: 'Delete this gathering?', message: `"${g.title}" on ${formatDate(g.date)}. Its attendance is hidden along with it.`, confirmLabel: 'Delete gathering', tone: 'danger' }))) return;
    try {
      await api.del(`/gatherings/${g.id}`);
      toast.success(`"${g.title}" was deleted.`);
      reload();
    } catch (e) {
      toast.error(e as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Attendance</h1>
        <Link to="/gatherings/new" className="btn btn-primary">
          New gathering
        </Link>
      </header>

      <div className="toolbar">
        <select
          aria-label="Filter by type"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All types</option>
          {GATHERING_TYPES.map((t) => (
            <option key={t} value={t}>
              {humanize(t)}
            </option>
          ))}
        </select>
        <label className="inline-field">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="inline-field">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </label>
      </div>

      <ErrorBanner error={error} onRetry={reload} />

      {loading && !data ? (
        <Spinner />
      ) : (
        data && (
          <div className="card table-card">
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Gathering</th>
                    <th>Type</th>
                    <th className="num">Members</th>
                    <th className="num">Visitors</th>
                    <th className="num">Total</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="empty">
                        No gatherings found.
                      </td>
                    </tr>
                  )}
                  {data.items.map((g) => (
                    <tr key={g.id}>
                      <td>
                        {formatDate(g.date)}
                        {g.startTime && <span className="muted small"> {formatTime(g.startTime)}</span>}
                      </td>
                      <td>
                        <Link to={`/gatherings/${g.id}/attendance`}>{g.title}</Link>
                      </td>
                      <td>{humanize(g.type)}</td>
                      <td className="num">{g.memberAttendanceCount}</td>
                      <td className="num">{g.visitorCount}</td>
                      <td className="num">
                        <strong>{g.totalAttendance}</strong>
                      </td>
                      <td className="row-actions">
                        <Link to={`/gatherings/${g.id}/edit`} className="btn btn-small">
                          Edit
                        </Link>
                        <button type="button" className="btn btn-small btn-danger-outline" onClick={() => remove(g)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.totalPages} totalCount={data.totalCount} onChange={setPage} />
          </div>
        )
      )}
    </>
  );
}
