import { useEffect, useRef, useState } from 'react';

const NUMBER = /\d[\d,]*(?:\.\d+)?/;

interface Parts {
  before: string;
  after: string;
  target: number;
  decimals: number;
  grouped: boolean;
}

/** Splits "GHS 18,420.50" into its text and the number inside it. null when there is no number to count. */
function split(text: string): Parts | null {
  const m = NUMBER.exec(text);
  if (!m) return null;
  const raw = m[0];
  const target = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(target)) return null;
  return {
    before: text.slice(0, m.index),
    after: text.slice(m.index + raw.length),
    target,
    decimals: raw.includes('.') ? raw.length - raw.indexOf('.') - 1 : 0,
    grouped: raw.includes(',')
  };
}

function show(p: Parts, n: number): string {
  const body = p.grouped
    ? n.toLocaleString('en-US', { minimumFractionDigits: p.decimals, maximumFractionDigits: p.decimals })
    : n.toFixed(p.decimals);
  return p.before + body + p.after;
}

/** A figure that counts up from zero to its value, keeping its currency sign, commas and decimals. */
export function CountUp({ value, duration = 1000 }: { value: string | number; duration?: number }) {
  const text = String(value);
  const [shown, setShown] = useState(text);
  const frame = useRef(0);

  useEffect(() => {
    const parts = split(text);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!parts || parts.target === 0 || still) {
      setShown(text);
      return;
    }
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3); // quick at first, then settles on the number
      setShown(t < 1 ? show(parts, parts.target * eased) : text);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    setShown(show(parts, 0));
    frame.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame.current);
  }, [text, duration]);

  // screen readers get the final figure at once, not every step of the count
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  );
}
