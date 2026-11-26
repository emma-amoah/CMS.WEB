import { Icon, type IconName } from './Icons';
import { Sparkline } from './charts';
import { CountUp } from './CountUp';

export type Tone = 'teal' | 'green' | 'orange' | 'purple' | 'blue' | 'rose';

export interface Delta {
  text: string;
  dir: 'up' | 'down' | 'flat';
}

interface Props {
  icon: IconName;
  tone: Tone;
  label: string;
  value: string | number;
  delta?: Delta | null;
  note?: string;
  spark?: number[];
}

/** A headline number with an icon tile, a change line and an optional trend line, in the Biz360 style. */
export function StatCard({ icon, tone, label, value, delta, note, spark }: Props) {
  return (
    <div className="dash-card stat-card">
      <div className="stat-card-head">
        <span className={`tile tile-${tone}`}>
          <Icon name={icon} />
        </span>
        <span className="stat-card-label">{label}</span>
      </div>
      <div className="stat-card-value">
        <CountUp value={value} />
      </div>
      {delta ? (
        <div
          className={`delta delta-${delta.dir}`}
          // a rise takes the card's own colour, darkened a little so the small text stays readable
          style={delta.dir === 'up' ? { color: `color-mix(in srgb, var(--c-${tone}) 72%, var(--text))` } : undefined}
        >
          {delta.dir !== 'flat' && <Icon name={delta.dir === 'up' ? 'trendUp' : 'trendDown'} />}
          <span>{delta.text}</span>
        </div>
      ) : (
        <div className="delta delta-note">{note ?? ' '}</div>
      )}
      {spark && <Sparkline values={spark} color={`var(--c-${tone})`} label={`${label} trend`} />}
    </div>
  );
}

/** A titled card that holds a chart or list. */
export function Panel({
  title,
  action,
  children,
  className = ''
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`dash-card panel ${className}`}>
      <div className="panel-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function PeriodToggle({ value, onChange }: { value: 6 | 12; onChange: (v: 6 | 12) => void }) {
  return (
    <div className="period-toggle" role="group" aria-label="Period">
      {([6, 12] as const).map((n) => (
        <button key={n} type="button" className={value === n ? 'active' : ''} aria-pressed={value === n} onClick={() => onChange(n)}>
          {n} Months
        </button>
      ))}
    </div>
  );
}
