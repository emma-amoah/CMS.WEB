import { useMemo, useState } from 'react';
import { api } from '../api/client';
import { fetchAll } from '../api/fetchAll';
import type { ChurchEvent } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EventForm } from '../components/EventForm';
import { ErrorBanner, Spinner, SuccessBanner } from '../components/Feedback';
import { useAsync } from '../hooks/useAsync';
import { formatDate, isoDate } from '../format';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MAX_CHIPS = 3;

interface Day {
  iso: string;
  date: Date;
  inMonth: boolean;
}

/** Every day shown for a month: whole weeks, Sunday first. */
function buildGrid(year: number, month: number): Day[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((first.getDay() + daysInMonth) / 7);
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { iso: isoDate(date), date, inMonth: date.getMonth() === month };
  });
}

type Panel = { mode: 'view' } | { mode: 'new' } | { mode: 'edit'; event: ChurchEvent };

/** The church calendar: everyone can read it; Admin and Pastor add, edit and delete events. */
export function CalendarPage() {
  const { hasAnyRole } = useAuth();
  const canEdit = hasAnyRole('Admin', 'Pastor');

  const today = new Date();
  const todayIso = isoDate(today);
  const [cursor, setCursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [selected, setSelected] = useState(todayIso);
  const [panel, setPanel] = useState<Panel>({ mode: 'view' });
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<Error | null>(null);

  const grid = useMemo(() => buildGrid(cursor.year, cursor.month), [cursor]);
  const from = grid[0].iso;
  const to = grid[grid.length - 1].iso;

  const { data, error, loading, reload } = useAsync(() => fetchAll<ChurchEvent>('/events', { from, to }), [from, to]);

  const byDate = useMemo(() => {
    const map = new Map<string, ChurchEvent[]>();
    for (const e of data ?? []) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return map;
  }, [data]);

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const dayEvents = byDate.get(selected) ?? [];

  function go(delta: number) {
    const d = new Date(cursor.year, cursor.month + delta, 1);
    setCursor({ year: d.getFullYear(), month: d.getMonth() });
    setPanel({ mode: 'view' });
  }

  function goToday() {
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelected(todayIso);
    setPanel({ mode: 'view' });
  }

  function pick(day: Day) {
    setSelected(day.iso);
    setPanel({ mode: 'view' });
    // choosing a day from a neighbouring month moves the calendar there
    if (!day.inMonth) setCursor({ year: day.date.getFullYear(), month: day.date.getMonth() });
  }

  function saved(e: ChurchEvent, wasEdit: boolean) {
    setNotice(wasEdit ? 'Event updated.' : 'Event added.');
    setPanel({ mode: 'view' });
    setSelected(e.date);
    // show the month the event is in
    const [y, m] = e.date.split('-').map(Number);
    setCursor({ year: y, month: m - 1 });
    reload();
  }

  async function remove(e: ChurchEvent) {
    if (!window.confirm(`Delete "${e.title}" (${formatDate(e.date)})?`)) return;
    setActionError(null);
    setNotice(null);
    try {
      await api.del(`/events/${e.id}`);
      setNotice('Event deleted.');
      reload();
    } catch (err) {
      setActionError(err as Error);
    }
  }

  return (
    <>
      <header className="page-header">
        <h1>Calendar</h1>
        {canEdit && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setNotice(null);
              setPanel({ mode: 'new' });
            }}
          >
            Add event
          </button>
        )}
      </header>

      <SuccessBanner message={notice} />
      <ErrorBanner error={actionError} />
      <ErrorBanner error={error} onRetry={reload} />

      <div className="calendar-layout">
        <section className="card calendar" aria-label="Month view">
          <div className="calendar-nav">
            <button type="button" className="btn btn-small" onClick={() => go(-1)} aria-label="Previous month">
              ‹
            </button>
            <h2 aria-live="polite">{monthLabel}</h2>
            <button type="button" className="btn btn-small" onClick={() => go(1)} aria-label="Next month">
              ›
            </button>
            <button type="button" className="btn btn-small" onClick={goToday}>
              Today
            </button>
          </div>

          <div className="calendar-grid" role="grid" aria-label={monthLabel}>
            {WEEKDAYS.map((w) => (
              <div key={w} className="calendar-weekday" role="columnheader">
                {w}
              </div>
            ))}
            {grid.map((day) => {
              const events = byDate.get(day.iso) ?? [];
              const cls = ['calendar-day', day.inMonth ? '' : 'outside', day.iso === todayIso ? 'today' : '', day.iso === selected ? 'selected' : '']
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={day.iso}
                  type="button"
                  role="gridcell"
                  className={cls}
                  onClick={() => pick(day)}
                  aria-pressed={day.iso === selected}
                  aria-label={`${formatDate(day.iso)}${events.length ? `, ${events.length} event${events.length > 1 ? 's' : ''}` : ''}`}
                >
                  <span className="calendar-date">{day.date.getDate()}</span>
                  {events.slice(0, MAX_CHIPS).map((e) => (
                    <span key={e.id} className="calendar-chip" title={e.title}>
                      {e.title}
                    </span>
                  ))}
                  {events.length > MAX_CHIPS && <span className="calendar-more">+{events.length - MAX_CHIPS} more</span>}
                </button>
              );
            })}
          </div>
          {loading && !data && <Spinner />}
        </section>

        <aside className="card calendar-panel" aria-label="Selected day">
          {panel.mode === 'new' && (
            <EventForm defaultDate={selected} onSaved={(e) => saved(e, false)} onCancel={() => setPanel({ mode: 'view' })} />
          )}
          {panel.mode === 'edit' && (
            <EventForm
              key={panel.event.id}
              event={panel.event}
              defaultDate={selected}
              onSaved={(e) => saved(e, true)}
              onCancel={() => setPanel({ mode: 'view' })}
            />
          )}
          {panel.mode === 'view' && (
            <>
              <h3>{formatDate(selected)}</h3>
              {dayEvents.length === 0 && <p className="muted">No events on this day.</p>}
              {dayEvents.map((e) => (
                <article key={e.id} className="calendar-event">
                  <h4>{e.title}</h4>
                  {e.description && <p className="calendar-event-details">{e.description}</p>}
                  {canEdit && (
                    <div className="row-actions">
                      <button type="button" className="btn btn-small" onClick={() => setPanel({ mode: 'edit', event: e })}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-small btn-danger-outline" onClick={() => remove(e)}>
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
        </aside>
      </div>
    </>
  );
}
