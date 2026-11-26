import { useEffect, useId, useRef, useState } from 'react';

/** Series colours (CSS variables, so they follow the light/dark theme). */
export const PALETTE = ['var(--c-teal)', 'var(--c-blue)', 'var(--c-orange)', 'var(--c-purple)', 'var(--c-rose)', 'var(--c-green)'];

/** Width of an element in pixels, kept up to date as it resizes. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Smooth line through the points that never overshoots (monotone cubic), so a curve cannot dip below zero. */
function smoothPath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M${pts[0].x},${pts[0].y}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / dx[i]);
  }
  const tangent: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    tangent.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  tangent.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      tangent[i] = (3 * a * slope[i]) / h;
      tangent[i + 1] = (3 * b * slope[i]) / h;
    }
  }
  let d = `M${pts[0].x},${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (tangent[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (tangent[i + 1] * dx[i]) / 3;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${pts[i + 1].x},${pts[i + 1].y}`;
  }
  return d;
}

interface SparklineProps {
  values: number[];
  color: string;
  label: string;
}

/** Small trend line for a stat card. Needs at least two values. */
export function Sparkline({ values, color, label }: SparklineProps) {
  const gradId = `spark-${useId().replace(/:/g, '')}`;
  const W = 200;
  const H = 84;
  const padX = 0; // runs edge to edge, like a fill that rises out of the card's bottom
  const padY = 16;
  if (values.length < 2) {
    return <div className="spark spark-empty" aria-hidden="true" />;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => ({
    x: padX + (i * (W - padX * 2)) / (values.length - 1),
    y: max === min ? H / 2 : H - padY - ((v - min) / span) * (H - padY * 2)
  }));
  const line = smoothPath(pts);
  const area = `${line} L${pts[pts.length - 1].x},${H} L${pts[0].x},${H} Z`;
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.5" />
          <stop offset="1" stopColor={color} stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} className="spark-line" style={{ stroke: color }} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export interface Slice {
  label: string;
  value: number;
  color?: string;
  /** text shown in the legend instead of the plain number */
  display?: string;
}

interface DonutProps {
  slices: Slice[];
  centerValue: string;
  centerLabel: string;
  label: string;
}

/** Ring chart with its legend beside it. */
export function Donut({ slices, centerValue, centerLabel, label }: DonutProps) {
  const R = 42;
  const C = 2 * Math.PI * R;
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  let offset = 0;
  return (
    <div className="donut-wrap">
      <div className="donut" role="img" aria-label={label}>
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={R} className="donut-track" />
          {total > 0 &&
            slices.map((s, i) => {
              const len = (s.value / total) * C;
              const el = (
                <circle
                  key={s.label}
                  cx="60"
                  cy="60"
                  r={R}
                  className="donut-slice"
                  style={{ stroke: s.color ?? PALETTE[i % PALETTE.length] }}
                  strokeDasharray={`${Math.max(len - (slices.length > 1 ? 1.5 : 0), 0)} ${C}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 60 60)"
                />
              );
              offset += len;
              return el;
            })}
        </svg>
        <div className="donut-center">
          <strong>{centerValue}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>
      <ul className="legend">
        {slices.map((s, i) => (
          <li key={s.label}>
            <span className="legend-dot" style={{ background: s.color ?? PALETTE[i % PALETTE.length] }} />
            <span className="legend-text">
              <span className="legend-name">{s.label}</span>
              <span className="legend-value">
                {s.display ?? s.value}
                {total > 0 && <span className="muted"> ({((s.value / total) * 100).toFixed(1)}%)</span>}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarItem {
  label: string;
  value: number;
  display: string;
  note?: string;
}

/** Horizontal bars with the label above or beside and the figure at the right (Biz360-style "by department" list). */
export function BarList({ items, color = 'var(--c-teal)' }: { items: BarItem[]; color?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="barlist">
      {items.map((item) => (
        <li key={item.label}>
          <span className="barlist-label" title={item.label}>
            {item.label}
          </span>
          <span className="barlist-track">
            <span className="barlist-fill" style={{ width: `${(item.value / max) * 100}%`, background: color }} />
          </span>
          <span className="barlist-value">
            {item.display}
            {item.note && <span className="muted"> {item.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface LineSeries {
  name: string;
  color: string;
  values: number[];
}

interface LineChartProps {
  labels: string[];
  series: LineSeries[];
  format?: (n: number) => string;
  label: string;
}

/** Round the top of the axis up to 1, 2, 5 or 10 times a power of ten, so the gridlines read cleanly. */
function niceMax(max: number): number {
  if (max <= 0) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / exp;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * exp;
}

/** Multi-series line chart drawn at its real pixel width, with a hover read-out. */
export function LineChart({ labels, series, format = (n) => String(n), label }: LineChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 280;
  const m = { top: 12, right: 14, bottom: 28, left: 44 };
  const W = Math.max(width, 280);
  const innerW = W - m.left - m.right;
  const innerH = H - m.top - m.bottom;
  const top = niceMax(Math.max(0, ...series.flatMap((s) => s.values)));
  const n = labels.length;
  const x = (i: number) => m.left + (n === 1 ? innerW / 2 : (i * innerW) / (n - 1));
  const y = (v: number) => m.top + innerH - (v / top) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((t) => (top * t) / 4);

  return (
    <div className="linechart" ref={ref}>
      {width > 0 && (
        <svg width={W} height={H} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={W - m.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={m.left - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
                {format(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) => (
            <text key={`${l}-${i}`} x={x(i)} y={H - 8} textAnchor="middle" className="chart-axis">
              {l}
            </text>
          ))}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={m.top} y2={m.top + innerH} className="chart-guide" />}
          {series.map((s) => {
            const pts = s.values.map((v, i) => ({ x: x(i), y: y(v) }));
            return (
              <g key={s.name}>
                <path d={smoothPath(pts)} className="chart-line" style={{ stroke: s.color }} />
                {pts.map((p, i) => (
                  <circle key={i} cx={p.x} cy={p.y} r={hover === i ? 5 : 3.5} className="chart-dot" style={{ stroke: s.color }} />
                ))}
              </g>
            );
          })}
          {labels.map((l, i) => {
            const slot = n === 1 ? innerW : innerW / (n - 1);
            return (
              <rect
                key={`hit-${l}-${i}`}
                x={x(i) - slot / 2}
                y={m.top}
                width={slot}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseMove={() => setHover(i)}
                onTouchStart={() => setHover(i)}
              />
            );
          })}
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div
          className="chart-tip"
          style={{ left: Math.min(Math.max(x(hover), 70), W - 70), top: m.top }}
          role="status"
        >
          <strong>{labels[hover]}</strong>
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}: {format(s.values[hover])}
            </span>
          ))}
        </div>
      )}
      {series.length > 1 && (
        <ul className="legend legend-inline">
          {series.map((s) => (
            <li key={s.name}>
              <span className="legend-dot" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ColumnChartProps {
  /** short labels under the columns */
  labels: string[];
  /** longer headings for the hover read-out; defaults to the labels */
  tipTitles?: string[];
  /** stacked from the bottom up, in this order */
  series: LineSeries[];
  format?: (n: number) => string;
  label: string;
}

/** Stacked column chart drawn at its real pixel width, with a hover read-out. */
export function ColumnChart({ labels, tipTitles, series, format = (n) => String(n), label }: ColumnChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 260;
  const m = { top: 12, right: 10, bottom: 30, left: 44 };
  const W = Math.max(width, 280);
  const innerW = W - m.left - m.right;
  const innerH = H - m.top - m.bottom;
  const n = labels.length;
  const totals = labels.map((_, i) => series.reduce((sum, s) => sum + (s.values[i] ?? 0), 0));
  const top = niceMax(Math.max(0, ...totals));
  const slot = innerW / Math.max(n, 1);
  const barW = Math.min(46, Math.max(4, slot * 0.62));
  const cx = (i: number) => m.left + slot * i + slot / 2;
  const y = (v: number) => m.top + innerH - (v / top) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((t) => (top * t) / 4);
  const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(innerW / 64))));

  return (
    <div className="linechart" ref={ref}>
      {width > 0 && (
        <svg width={W} height={H} role="img" aria-label={label} onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.left} x2={W - m.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={m.left - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
                {format(t)}
              </text>
            </g>
          ))}
          {labels.map((l, i) =>
            i % every === 0 ? (
              <text key={`${l}-${i}`} x={cx(i)} y={H - 10} textAnchor="middle" className="chart-axis">
                {l}
              </text>
            ) : null
          )}
          {labels.map((l, i) => {
            let base = 0;
            return (
              <g key={`col-${l}-${i}`} opacity={hover === null || hover === i ? 1 : 0.55}>
                {series.map((s) => {
                  const v = s.values[i] ?? 0;
                  if (v <= 0) return null;
                  const y0 = y(base);
                  base += v;
                  const y1 = y(base);
                  return <rect key={s.name} x={cx(i) - barW / 2} y={y1} width={barW} height={Math.max(y0 - y1 - 1, 1)} rx={2} style={{ fill: s.color }} />;
                })}
              </g>
            );
          })}
          {labels.map((l, i) => (
            <rect
              key={`hit-${l}-${i}`}
              x={m.left + slot * i}
              y={m.top}
              width={slot}
              height={innerH}
              fill="transparent"
              onMouseEnter={() => setHover(i)}
              onMouseMove={() => setHover(i)}
              onTouchStart={() => setHover(i)}
            />
          ))}
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div className="chart-tip" style={{ left: Math.min(Math.max(cx(hover), 70), W - 70), top: m.top }} role="status">
          <strong>{tipTitles?.[hover] ?? labels[hover]}</strong>
          {series.map((s) => (
            <span key={s.name}>
              <i style={{ background: s.color }} /> {s.name}: {format(s.values[hover] ?? 0)}
            </span>
          ))}
          {series.length > 1 && <span>Total: {format(totals[hover])}</span>}
        </div>
      )}
      {series.length > 1 && (
        <ul className="legend legend-inline">
          {series.map((s) => (
            <li key={s.name}>
              <span className="legend-dot" style={{ background: s.color }} />
              {s.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface TimelinePoint {
  /** short text under the axis, for example "31 Oct" */
  label: string;
  /** title in the hover box, for example "Tue 24 Nov" */
  tip: string;
  value: number;
}

interface TimelineChartProps {
  points: TimelinePoint[];
  /** full figure for the hover box */
  format: (n: number) => string;
  /** short figure for the left axis */
  formatAxis: (n: number) => string;
  label: string;
  color?: string;
}

/** Top of the axis for four even gridlines: 1, 2, 4, 6, 8 or 10 times a power of ten. */
function niceTop(v: number): number {
  if (v <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(v));
  const f = v / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * pow;
}

/**
 * Area chart over time: soft line, faded fill, grid lines, a dot on the chosen point and a hover box.
 * The last point is chosen at first; move the pointer (or use the arrow keys) to look at another.
 */
export function TimelineChart({ points, format, formatAxis, label, color = 'var(--primary)' }: TimelineChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [picked, setPicked] = useState<number | null>(null);
  const id = useId();

  const H = 280;
  const M = { l: 46, r: 18, t: 16, b: 30 };
  const n = points.length;
  if (n === 0) return <div ref={ref} className="tl" />;

  const active = Math.min(picked ?? n - 1, n - 1);
  const innerW = Math.max(width - M.l - M.r, 1);
  const innerH = H - M.t - M.b;
  const top = niceTop(Math.max(...points.map((p) => p.value)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (top / 4) * i);
  const x = (i: number) => M.l + (n === 1 ? innerW / 2 : (i * innerW) / (n - 1));
  const y = (v: number) => M.t + innerH - (v / top) * innerH;
  const pts = points.map((p, i) => ({ x: x(i), y: y(p.value) }));
  const line = smoothPath(pts);
  const area = `${line} L${pts[n - 1].x},${M.t + innerH} L${pts[0].x},${M.t + innerH} Z`;

  // about five labels under the axis, always including the last
  const every = Math.max(1, Math.round(n / 5));
  const labelled = points.map((_, i) => i).filter((i) => (n - 1 - i) % every === 0);

  function move(e: React.PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left - M.l;
    setPicked(Math.max(0, Math.min(n - 1, Math.round((px / innerW) * (n - 1)))));
  }

  function keys(e: React.KeyboardEvent) {
    if (e.key === 'ArrowLeft') setPicked(Math.max(0, active - 1));
    else if (e.key === 'ArrowRight') setPicked(Math.min(n - 1, active + 1));
    else if (e.key === 'Home') setPicked(0);
    else if (e.key === 'End') setPicked(n - 1);
    else return;
    e.preventDefault();
  }

  const ax = pts[active].x;
  const ay = pts[active].y;
  const boxOnLeft = ax > width / 2;

  return (
    <div ref={ref} className="tl" tabIndex={0} onKeyDown={keys} onPointerLeave={() => setPicked(null)} role="group" aria-label={label}>
      {width > 0 && (
        <>
          <svg width={width} height={H} onPointerMove={move} onPointerDown={move} aria-hidden="true">
            <defs>
              <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: color }} stopOpacity="0.38" />
                <stop offset="100%" style={{ stopColor: color }} stopOpacity="0.02" />
              </linearGradient>
            </defs>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={M.l} x2={width - M.r} y1={y(t)} y2={y(t)} className="tl-grid" />
                <text x={M.l - 8} y={y(t) + 4} textAnchor="end" className="tl-axis">
                  {formatAxis(t)}
                </text>
              </g>
            ))}
            {labelled.map((i) => (
              <text key={i} x={pts[i].x} y={H - 8} textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'} className="tl-axis">
                {points[i].label}
              </text>
            ))}
            <path d={area} fill={`url(#${id}-fill)`} />
            <path d={line} className="tl-line" style={{ stroke: color }} />
            <line x1={ax} x2={ax} y1={M.t} y2={M.t + innerH} className="tl-guide" />
            <circle cx={ax} cy={ay} r="6" className="tl-dot" style={{ fill: color }} />
          </svg>
          <div className="tl-tip" style={{ left: ax, top: ay, transform: `translate(${boxOnLeft ? 'calc(-100% - 14px)' : '14px'}, -50%)` }}>
            <strong>{format(points[active].value)}</strong>
            <span>{points[active].tip}</span>
          </div>
          <span className="sr-only" aria-live="polite">
            {points[active].tip}: {format(points[active].value)}
          </span>
        </>
      )}
    </div>
  );
}
