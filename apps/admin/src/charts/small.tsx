/** Small figures that are not full charts: sparkline, meter, segmented bar, ranked bars. */
import type { ReactNode } from 'react';
import { useState } from 'react';
import { percent } from '../lib/format.ts';
import { evenShares } from './scale.ts';

/** The shape of a development without numbers. The value next to it says how much. */
export function Sparkline({
  values,
  width = 96,
  height = 30,
}: {
  values: readonly number[];
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const x = (i: number): number => 3 + ((width - 8) * i) / (values.length - 1);
  const y = (v: number): number => height - 4 - ((height - 8) * (v - low)) / span;
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  return (
    <svg className="sparkline" width={width} height={height} aria-hidden="true">
      <path d={line} />
      <circle cx={x(values.length - 1)} cy={y(values.at(-1)!)} r={3} />
    </svg>
  );
}

/** One share of a whole, 0-1. */
export const Meter = ({ value, label, color = 'var(--chart-1)' }: { value: number; label: string; color?: string }) => (
  <span className="meter" role="img" aria-label={label}>
    <span style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
  </span>
);

export interface Part {
  label: string;
  value: number;
  color: string;
}

/** One whole split into a few ordered parts, with a list that names them. `digits` belong to the percentages. */
export function PartsBar({
  label,
  parts,
  format,
  digits = 0,
}: {
  label: string;
  parts: readonly Part[];
  format: (value: number, share: string) => string;
  digits?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const shares = evenShares(
    parts.map((p) => p.value),
    digits,
  );
  const text = (p: Part, i: number): string => {
    const share = shares[i]!;
    // Something that is there must not read as nothing.
    return format(
      p.value,
      p.value > 0 && share === 0 ? `<${percent(0.01 / 10 ** digits, digits)}` : percent(share, digits),
    );
  };
  return (
    <div className="parts">
      <div
        className="parts-bar"
        role="img"
        aria-label={`${label}: ${parts.map((p, i) => `${p.label} ${text(p, i)}`).join(', ')}`}
      >
        {parts.map(
          (p, i) =>
            p.value > 0 && (
              <span
                key={p.label}
                style={{ flexGrow: p.value, background: p.color }}
                data-dim={active !== null && active !== i}
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
              />
            ),
        )}
      </div>
      <ul className="parts-list">
        {parts.map((p, i) => (
          <li
            key={p.label}
            data-active={active === i}
            onPointerEnter={() => setActive(i)}
            onPointerLeave={() => setActive(null)}
          >
            <span className="parts-key" style={{ background: p.color }} />
            <span className="grow">{p.label}</span>
            <span className="nums">{text(p, i)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface RankedBar {
  key: string;
  label: ReactNode;
  value: number;
  text: string;
  href?: string;
}

/** Largest first, all on one baseline, the number at the end. */
export function RankedBars({ bars }: { bars: readonly RankedBar[] }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ol className="ranked">
      {bars.map((b) => (
        <li key={b.key}>
          <span className="ranked-label">{b.href ? <a href={b.href}>{b.label}</a> : b.label}</span>
          <span className="ranked-track">
            <span className="ranked-bar" style={{ width: `${(b.value / max) * 100}%` }} />
          </span>
          <span className="ranked-value nums">{b.text}</span>
        </li>
      ))}
    </ol>
  );
}
