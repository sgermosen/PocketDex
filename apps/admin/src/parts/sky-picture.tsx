/** A little scene in the colours of a festival or a globe, so that nobody has to imagine them. */

import type { RealmTheme } from '@game/core';
import type { ReactElement } from 'react';
import { useId } from 'react';

type Particles = RealmTheme['particles'];

const WIDTH = 340;
const HEIGHT = 170;
const CONFETTI = ['#ff5d8f', '#ffcf33', '#3fb8af', '#5a8bf0'];
const NIGHT = '#16202c';
const LAMP = '#ffd98a';

/** Always the same places. Two irrational steps spread them evenly, without rows that the eye could follow. */
const PLACES = Array.from({ length: 30 }, (_, i) => ({
  x: ((0.5 + i * 0.7548776662) % 1) * WIDTH,
  y: 8 + ((0.5 + i * 0.5698402909) % 1) * 112,
  turn: (i * 53) % 180,
  size: 0.6 + ((i * 7) % 5) / 6,
}));

const star = 'M0-5L1.3-1.3 5 0 1.3 1.3 0 5-1.3 1.3-5 0-1.3-1.3z';
const leaf = 'M0-6C4-3 4 3 0 6-4 3-4-3 0-6z';

function shape(kind: Particles, i: number): ReactElement {
  switch (kind) {
    case 'stars':
      return <path d={star} fill="#fff6d8" />;
    case 'snow':
      return <circle r={3} fill="#ffffff" />;
    case 'fireflies':
      return (
        <>
          <circle r={7} fill={LAMP} opacity={0.26} />
          <circle r={2.4} fill="#fff3b8" />
        </>
      );
    case 'bubbles':
      return <circle r={5} fill="#ffffff" fillOpacity={0.16} stroke="#ffffff" strokeOpacity={0.75} />;
    case 'confetti':
      return <rect x={-2.2} y={-4} width={4.4} height={8} rx={1} fill={CONFETTI[i % CONFETTI.length]} />;
    case 'petals':
      return <path d={leaf} fill="#ffd3e0" />;
    case 'leaves':
      return <path d={leaf} fill="#e39a3b" />;
    case 'rain':
      return <path d="M0-6V6" stroke="#dcecff" strokeWidth={1.6} strokeLinecap="round" />;
    case 'crumbs':
      return <rect x={-2} y={-2} width={4} height={4} rx={1.4} fill="#c98b4e" />;
    case 'dust':
      return <circle r={1.7} fill="#fff2d2" opacity={0.85} />;
  }
}

export function SkyPicture({
  sky,
  particles,
  ground = NIGHT,
}: {
  sky: readonly [top: string, bottom: string];
  particles?: Particles | undefined;
  /** Left out: a silhouette against the evening sky. */
  ground?: string;
}) {
  const skyId = useId();
  return (
    <svg
      className="sky-picture"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={skyId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="0.92" stopColor={sky[1]} />
        </linearGradient>
      </defs>
      <rect width={WIDTH} height={HEIGHT} fill={`url(#${skyId})`} />
      {particles &&
        PLACES.map((p, i) => (
          <g
            key={i}
            transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${particles === 'rain' ? 12 : p.turn}) scale(${p.size})`}
            opacity={0.9}
          >
            {shape(particles, i)}
          </g>
        ))}
      <path d={`M0 142C70 112 130 128 190 136S300 118 ${WIDTH} 130V${HEIGHT}H0z`} fill={ground} opacity={0.5} />
      <path d={`M0 158C60 144 120 150 176 150S290 146 ${WIDTH} 154V${HEIGHT}H0z`} fill={ground} />
      <path d="M92 153v-24l15-12 15 12v24zM232 152v-19l12-10 12 10v19z" fill={NIGHT} />
      <path d="M100 133h5v6h-5zM109 133h5v6h-5zM240 137h4.5v5h-4.5z" fill={LAMP} />
    </svg>
  );
}
