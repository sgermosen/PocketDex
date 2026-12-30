/** Values over time as lines or columns, with a crosshair, a tooltip and arrow keys. */
import type { PointerEvent } from 'react';
import { useState } from 'react';
import { t } from '../ui/texts.ts';
import { labelledPlaces, niceTicks } from './scale.ts';
import { useWidth } from './use-width.ts';

export interface Series {
  label: string;
  /** CSS colour, one of the chart tokens. */
  color: string;
  values: readonly number[];
}

export interface DayChartProps {
  /** Read by screen readers together with the active value. */
  label: string;
  kind: 'lines' | 'columns';
  series: readonly Series[];
  /** Text below the axis and in the tooltip, one per place. */
  places: ReadonlyArray<{ short: string; long: string }>;
  format: (value: number) => string;
  /** Shorter form for the axis. */
  formatAxis?: (value: number) => string;
  height?: number;
}

const TOP = 12;
const BOTTOM = 26;
/** Room for half of the last label. */
const RIGHT = 22;

export function DayChart({ label, kind, series, places, format, formatAxis = format, height = 220 }: DayChartProps) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState<number | null>(null);
  const count = places.length;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const ticks = niceTicks(max, height > 180 ? 5 : 4);
  const left = 10 + Math.max(...ticks.map((v) => formatAxis(v).length)) * 7;
  const plotWidth = Math.max(0, width - left - RIGHT);
  const plotHeight = height - TOP - BOTTOM;
  const band = count ? plotWidth / count : 0;
  const x = (i: number): number =>
    left + (kind === 'columns' ? band * (i + 0.5) : count > 1 ? (plotWidth * i) / (count - 1) : plotWidth / 2);
  const y = (v: number): number => TOP + plotHeight * (1 - v / ticks.at(-1)!);
  const shown = active !== null && active < count ? active : null;

  const point = (event: PointerEvent<HTMLDivElement>): void => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    const i = kind === 'columns' ? Math.floor(at / band) : Math.round((at / plotWidth) * (count - 1));
    setActive(i >= 0 && i < count && at >= -8 ? i : null);
  };
  const reading = (i: number): string =>
    `${places[i]!.long}: ${series.map((s) => `${format(s.values[i]!)} ${s.label}`).join(', ')}`;

  return (
    <div
      className="chart"
      ref={ref}
      style={{ height }}
      onPointerMove={point}
      onPointerDown={point}
      onPointerLeave={() => setActive(null)}
    >
      {!count && <p className="muted">{t.noPlaces}</p>}
      {width > 0 && count > 0 && (
        <>
          <svg width={width} height={height} aria-hidden="true">
            {ticks.map((v) => (
              <g key={v}>
                <line
                  className={v === 0 ? 'chart-base' : 'chart-grid'}
                  x1={left}
                  x2={width - RIGHT}
                  y1={y(v)}
                  y2={y(v)}
                />
                <text className="chart-tick" x={left - 8} y={y(v)} dy="0.32em" textAnchor="end">
                  {formatAxis(v)}
                </text>
              </g>
            ))}
            {labelledPlaces(count, plotWidth).map((i) => (
              <text key={i} className="chart-tick" x={x(i)} y={height - 7} textAnchor="middle">
                {places[i]!.short}
              </text>
            ))}
            {kind === 'columns' ? (
              <Columns series={series[0]!} x={x} y={y} band={band} active={shown} />
            ) : (
              <Lines series={series} x={x} y={y} active={shown} top={TOP} base={TOP + plotHeight} />
            )}
          </svg>
          <input
            className="chart-keys"
            type="range"
            min={0}
            max={count - 1}
            value={shown ?? count - 1}
            aria-label={label}
            aria-valuetext={reading(shown ?? count - 1)}
            onChange={(e) => setActive(Number(e.target.value))}
            onFocus={() => setActive((i) => i ?? count - 1)}
            onBlur={() => setActive(null)}
          />
          {shown !== null && (
            <Tooltip
              place={places[shown]!.long}
              series={series}
              index={shown}
              format={format}
              x={x(shown)}
              width={width}
            />
          )}
        </>
      )}
    </div>
  );
}

interface Plot {
  x: (i: number) => number;
  y: (v: number) => number;
  active: number | null;
}

function Columns({ series, x, y, band, active }: Plot & { series: Series; band: number }) {
  const thick = Math.max(1, Math.min(24, band - 2, band * 0.72 + 1));
  const round = Math.min(4, thick / 2);
  const base = y(0);
  return series.values.map((v, i) => {
    if (v <= 0) return null;
    const top = Math.min(y(v), base - 1);
    const r = Math.min(round, base - top);
    const start = x(i) - thick / 2;
    return (
      <path
        key={i}
        className="chart-column"
        data-dim={active !== null && active !== i}
        style={{ fill: series.color }}
        d={`M${start} ${base}V${top + r}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${base}z`}
      />
    );
  });
}

function Lines({ series, x, y, active, top, base }: Plot & { series: readonly Series[]; top: number; base: number }) {
  const only = series.length === 1;
  return (
    <>
      {active !== null && <line className="chart-cross" x1={x(active)} x2={x(active)} y1={top} y2={base} />}
      {series.map((s) => {
        const last = s.values.length - 1;
        const line = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
        const dot = active ?? last;
        return (
          <g key={s.label}>
            {only && <path d={`${line}L${x(last)} ${base}L${x(0)} ${base}z`} style={{ fill: s.color }} opacity={0.1} />}
            <path className="chart-line" d={line} style={{ stroke: s.color }} />
            <circle className="chart-dot" cx={x(dot)} cy={y(s.values[dot]!)} r={4.5} style={{ fill: s.color }} />
          </g>
        );
      })}
    </>
  );
}

function Tooltip({
  place,
  series,
  index,
  format,
  x,
  width,
}: {
  place: string;
  series: readonly Series[];
  index: number;
  format: (value: number) => string;
  x: number;
  width: number;
}) {
  const leftSide = x > width / 2;
  return (
    <div
      className="chart-tip"
      style={{ left: x, transform: `translateX(${leftSide ? 'calc(-100% - 12px)' : '12px'})` }}
    >
      <p className="chart-tip-place">{place}</p>
      {series.map((s) => (
        <p key={s.label} className="chart-tip-row">
          <span className="chart-key" style={{ background: s.color }} />
          <strong>{format(s.values[index]!)}</strong>
          <span className="muted">{s.label}</span>
        </p>
      ))}
    </div>
  );
}
