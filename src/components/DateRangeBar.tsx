import { daysAgo, formatDate, isoDate } from '../format';
import { daysInRange, monthRange } from '../pages/dashboard/dashboardUtils';

interface Props {
  from: string;
  to: string;
  onChange: (from: string, to: string) => void;
}

/** From/To date inputs, quick ranges (the one in use is highlighted) and a plain-words summary of the period. */
export function DateRangeBar({ from, to, onChange }: Props) {
  const today = isoDate(new Date());
  const presets = [
    { label: 'This month', ...monthRange('this') },
    { label: 'Last month', ...monthRange('last') },
    { label: 'Last 30 days', from: daysAgo(30), to: today },
    { label: 'Last 90 days', from: daysAgo(90), to: today },
    { label: 'This year', from: `${new Date().getFullYear()}-01-01`, to: today }
  ];
  const valid = from && to && from <= to;

  return (
    <div className="range-bar">
      <div className="toolbar">
        <label className="inline-field">
          From
          <input type="date" value={from} onChange={(e) => onChange(e.target.value, to)} />
        </label>
        <label className="inline-field">
          To
          <input type="date" value={to} onChange={(e) => onChange(from, e.target.value)} />
        </label>
      </div>
      <div className="presets" role="group" aria-label="Quick ranges">
        {presets.map((p) => {
          const active = p.from === from && p.to === to;
          return (
            <button key={p.label} type="button" className={active ? 'active' : ''} aria-pressed={active} onClick={() => onChange(p.from, p.to)}>
              {p.label}
            </button>
          );
        })}
      </div>
      {valid && (
        <p className="range-summary small muted">
          Showing {formatDate(from)} to {formatDate(to)} ({daysInRange(from, to)} days). Every figure on this page covers this period.
        </p>
      )}
    </div>
  );
}
