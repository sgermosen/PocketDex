/** What floats through the air of a globe: petals, snow, fireflies... An endless, calm stream around the place we look at. */
import { ViroNode, ViroParticleEmitter } from '@reactvision/react-viro';
import type { RefObject } from 'react';
import { useDebugWeather } from '../../debug/registry.ts';
import type { V3 } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import type { AirKind } from './moods.ts';
import { FOR_PARTICLES, useSprites } from './sprite-materials.ts';
import type { SpriteName } from './sprites.ts';

export interface Drift {
  sprite: SpriteName;
  colors: [string, string];
  /** Compared with the usual size. */
  size: number;
  /** Compared with the usual number. */
  many: number;
  /** Seconds. */
  life: number;
  /** Metres per second for a place that is one metre wide. */
  speed: [V3, V3];
  spin: number;
  shine: boolean;
  /** Where they appear: 0 = everywhere, 1 = only at the top. */
  above: number;
  see: number;
}
export const DRIFTS: Record<Exclude<AirKind, 'none'>, Drift> = {
  petals: {
    sprite: 'petal',
    colors: ['#ffc9da', '#fff3f6'],
    size: 1.8,
    many: 1,
    life: 7,
    speed: [
      [-0.03, -0.11, -0.03],
      [0.09, -0.05, 0.03],
    ],
    spin: 400,
    shine: false,
    above: 0.7,
    see: 0.95,
  },
  snow: {
    sprite: 'dot',
    colors: ['#ffffff', '#e2f0ff'],
    size: 0.95,
    many: 2,
    life: 7,
    speed: [
      [-0.03, -0.13, -0.03],
      [0.03, -0.07, 0.03],
    ],
    spin: 0,
    shine: false,
    above: 0.7,
    see: 0.92,
  },
  fireflies: {
    sprite: 'glow',
    colors: ['#ffe27a', '#ffc04d'],
    size: 1.9,
    many: 0.5,
    life: 5,
    speed: [
      [-0.05, -0.02, -0.05],
      [0.05, 0.05, 0.05],
    ],
    spin: 0,
    shine: true,
    above: 0,
    see: 1,
  },
  bubbles: {
    sprite: 'bubble',
    colors: ['#ffffff', '#d8f4ff'],
    size: 1.7,
    many: 0.45,
    life: 7,
    speed: [
      [-0.03, 0.03, -0.03],
      [0.04, 0.09, 0.03],
    ],
    spin: 0,
    shine: true,
    above: 0,
    see: 0.85,
  },
  crumbs: {
    sprite: 'crumb',
    colors: ['#f7dca6', '#ffffff'],
    size: 1,
    many: 1.1,
    life: 7,
    speed: [
      [-0.02, -0.1, -0.02],
      [0.03, -0.05, 0.02],
    ],
    spin: 300,
    shine: false,
    above: 0.7,
    see: 0.95,
  },
  confetti: {
    sprite: 'paper',
    colors: ['#ff6b7f', '#ffd34d'],
    size: 1.15,
    many: 1.2,
    life: 6,
    speed: [
      [-0.04, -0.13, -0.03],
      [0.04, -0.07, 0.03],
    ],
    spin: 700,
    shine: false,
    above: 0.7,
    see: 1,
  },
  dust: {
    sprite: 'glow',
    colors: ['#fff0cf', '#ffdca0'],
    size: 0.8,
    many: 1.2,
    life: 8,
    speed: [
      [-0.012, -0.012, -0.012],
      [0.02, 0.016, 0.012],
    ],
    spin: 0,
    shine: true,
    above: 0,
    see: 0.8,
  },
  stars: {
    sprite: 'spark',
    colors: ['#ffffff', '#cfd6ff'],
    size: 1.7,
    many: 0.6,
    life: 4,
    speed: [
      [-0.008, -0.01, -0.008],
      [0.008, 0.012, 0.008],
    ],
    spin: 0,
    shine: true,
    above: 0.2,
    see: 1,
  },
  leaves: {
    sprite: 'leaf',
    colors: ['#f0a04b', '#d9d062'],
    size: 2,
    many: 0.8,
    life: 7,
    speed: [
      [-0.05, -0.12, -0.03],
      [0.1, -0.06, 0.04],
    ],
    spin: 420,
    shine: false,
    above: 0.7,
    see: 1,
  },
  rain: {
    sprite: 'streak',
    colors: ['#e3f3ff', '#b9dcf2'],
    size: 2.6,
    many: 1.8,
    life: 1.3,
    speed: [
      [-0.03, -0.85, 0],
      [-0.02, -0.7, 0],
    ],
    spin: 0,
    shine: true,
    above: 0.9,
    see: 0.3,
  },
};

export interface AirProps {
  kind: AirKind;
  /** Half widths of the room in metres, and its middle. */
  room: V3;
  at?: V3;
  /** Usual width of one speck in metres. */
  size: number;
  amount: number;
  /** Instead of its usual ones. */
  colors?: readonly [string, string] | undefined;
  /** Moves the room along, for example with the player. */
  node?: RefObject<ViroNode | null>;
}

const ONE: V3 = [1, 1, 1];
const GONE: V3 = [0.001, 0.001, 1];

export function Air({ kind, room, at = [0, 0, 0], size, amount, colors, node }: AirProps) {
  'use no memo'; // the engine changes the objects it is given: they must be new in every render
  const quality = useQuality();
  const seen = useDebugWeather((w) => w.air) ?? kind;
  const drift = seen === 'none' ? null : DRIFTS[seen];
  const files = useSprites(drift ? [drift.sprite] : [], FOR_PARTICLES);
  if (!drift || !files) return null;
  const count = Math.round(amount * drift.many * quality.particles);
  if (count < 1) return null;
  const life: [number, number] = [drift.life * 700, drift.life * 1000];
  const scale = Math.max(...room) * 2;
  const speed = (v: V3): V3 => [v[0] * scale, v[1] * room[1] * 2, v[2] * scale];
  const width = size * drift.size;
  const rate = Math.max(1, Math.round((count * 1000) / life[1]));
  const lift = drift.above * room[1];
  return (
    <ViroNode position={at} {...(node ? { ref: node as RefObject<ViroNode> } : {})}>
      <ViroParticleEmitter
        position={[0, lift, 0]}
        run
        loop
        duration={4000}
        fixedToEmitter={!node}
        image={{
          source: files[drift.sprite] as { uri: string },
          width,
          height: width,
          ...(drift.shine ? { blendMode: 'Add' as const, bloomThreshold: 0.7 } : { blendMode: 'Alpha' as never }),
        }}
        spawnBehavior={{
          emissionRatePerSecond: [rate, rate + 1],
          particleLifetime: life,
          maxParticles: count + 8,
          // the first ones are there at once
          emissionBurst: [{ time: 0, min: Math.round(count * 0.5), max: Math.round(count * 0.6), cycles: 1 }],
          spawnVolume: {
            shape: 'box',
            params: [room[0] * 2, room[1] * 2 * (1 - drift.above * 0.8), room[2] * 2],
            spawnOnSurface: false,
          },
        }}
        particleAppearance={{
          // light fades, everything else grows and shrinks: the reason stands in effects/Effects.tsx
          ...(drift.shine
            ? {
                opacity: {
                  initialRange: [0, 0],
                  factor: 'time',
                  interpolation: [
                    { endValue: drift.see, interval: [0, life[0] * 0.25] },
                    { endValue: 0, interval: [life[0] * 0.7, life[1]] },
                  ],
                },
                scale: {
                  initialRange: [
                    [0.55, 0.55, 1],
                    [1.25, 1.25, 1],
                  ],
                },
              }
            : {
                scale: {
                  // particles that do not travel with their source keep the size of their first moment as their measure
                  initialRange: node ? [ONE, ONE] : [GONE, GONE],
                  factor: 'time',
                  interpolation: [
                    ...(node ? [] : [{ endValue: ONE, interval: [0, life[0] * 0.12] as [number, number] }]),
                    { endValue: GONE, interval: [life[0] * 0.86, life[0]] },
                  ],
                },
              }),
          color: { initialRange: colors && seen === kind ? [...colors] : drift.colors },
          ...(drift.spin
            ? {
                rotation: {
                  initialRange: [-180, 180],
                  factor: 'time',
                  interpolation: [{ endValue: drift.spin, interval: [0, life[1]] }],
                },
              }
            : {}),
        }}
        particlePhysics={{ velocity: { initialRange: [speed(drift.speed[0]), speed(drift.speed[1])] } }}
      />
    </ViroNode>
  );
}
