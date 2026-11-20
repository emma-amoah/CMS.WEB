import { isoDate } from '../../format';

export interface MonthBucket {
  /** yyyy-MM */
  key: string;
  /** "Jun", or "Jan 27" when the year changes (and on the first month shown) */
  label: string;
  /** first day of the month (yyyy-MM-dd) */
  from: string;
  /** last day of the month, or today for the current month */
  to: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The last `count` calendar months, oldest first, ending with the current month. */
export function lastMonths(count: number, now: Date = new Date()): MonthBucket[] {
  const out: MonthBucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const first = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const to = i === 0 ? now : last;
    const showYear = out.length === 0 || first.getMonth() === 0;
    out.push({
      key: isoDate(first).slice(0, 7),
      label: showYear ? `${MONTHS[first.getMonth()]} ${String(first.getFullYear()).slice(2)}` : MONTHS[first.getMonth()],
      from: isoDate(first),
      to: isoDate(to)
    });
  }
  return out;
}

/** Percentage change from `previous` to `current`; null when there is nothing to compare with. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return ((current - previous) / previous) * 100;
}

export function signed(n: number, digits = 0): string {
  const text = Math.abs(n).toFixed(digits);
  return `${n > 0 ? '+' : n < 0 ? '-' : ''}${text}`;
}

export function compactMoney(n: number): string {
  return new Intl.NumberFormat('en-GH', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function plusDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

function parseDay(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Number of days in a range, counting both ends (1 Nov to 30 Nov is 30). */
export function daysInRange(from: string, to: string): number {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000) + 1;
}

/** The range of the same length that ends the day before `from`, for "compared with the previous period". */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const length = daysInRange(from, to);
  const end = parseDay(from);
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(start.getDate() - (length - 1));
  return { from: isoDate(start), to: isoDate(end) };
}

/** First and last day of this month (up to today) or of last month, as yyyy-MM-dd. */
export function monthRange(which: 'this' | 'last', now: Date = new Date()): { from: string; to: string } {
  const offset = which === 'this' ? 0 : -1;
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = which === 'this' ? now : new Date(now.getFullYear(), now.getMonth(), 0);
  return { from: isoDate(first), to: isoDate(last) };
}

/** "+12.5% vs previous period" style delta; null when there is nothing to compare with. */
export function periodDelta(current: number, previous: number, days: number): { text: string; dir: 'up' | 'down' | 'flat' } | null {
  const pct = pctChange(current, previous);
  if (pct === null) return null;
  return { text: `${signed(pct, 1)}% vs previous ${days} days`, dir: pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat' };
}
