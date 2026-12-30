/** Shows short effects: somebody calls `burst`, the particles fly, and everything is tidied away afterwards. */
import { ViroNode, ViroParticleEmitter } from '@reactvision/react-viro';
import { useEffect, useState } from 'react';
import type { AssetSource } from '../../contracts/services.ts';
import { useSprites } from '../look/sprite-materials.ts';
import { SPRITES } from '../look/sprites.ts';
import { loop } from '../loop.ts';
import type { V3 } from '../math.ts';
import { useQuality } from '../use-quality.ts';
import type { Layer, Recipe } from './recipes.ts';
import { lasts } from './recipes.ts';

export interface Burst {
  recipe: Recipe;
  /** Feet of whoever does it. */
  at: V3;
  /** Height of the creature in metres. */
  height: number;
  tint?: [main: string, accent: string];
  /** Everything is this much bigger (or smaller) than life. */
  grow?: number;
}
interface Running extends Burst {
  id: number;
  until: number;
}
type Listener = (burst: Burst) => void;
const listeners = new Set<Listener>();
/** Starts an effect in the set that is on stage. */
export const burst = (effect: Burst): void => {
  for (const listener of listeners) listener(effect);
};

/** Never more at once, however wildly somebody taps. */
const MOST = 14;
let nextId = 1;

export function Effects() {
  const [running, setRunning] = useState<Running[]>([]);
  const files = useSprites(SPRITES);
  useEffect(() => {
    let alive: Running[] = [];
    const listen: Listener = (effect) => {
      alive = [...alive.slice(-MOST + 1), { ...effect, id: nextId++, until: loop.frame.time + lasts(effect.recipe) }];
      setRunning(alive);
    };
    listeners.add(listen);
    const stop = loop.onFrame(({ time }) => {
      if (!alive.some((effect) => effect.until < time)) return;
      alive = alive.filter((effect) => effect.until >= time);
      setRunning(alive);
    });
    return () => {
      listeners.delete(listen);
      stop();
    };
  }, []);
  if (!files) return null;
  return (
    <>
      {running.map((effect) => (
        <ViroNode key={effect.id} position={effect.at}>
          {effect.recipe.map((layer, i) => (
            <Particles
              key={`${effect.id}-${i}`}
              layer={layer}
              file={files[layer.sprite]!}
              height={effect.height}
              grow={effect.grow ?? 1}
              tint={effect.tint}
            />
          ))}
        </ViroNode>
      ))}
    </>
  );
}

const DEFAULT_TINT: [string, string] = ['#ffd9a0', '#ffffff'];
/** So many drops in one round. The engine needs three frames to begin a new round: with one drop in each nothing would ever fall on a slow computer. */
const DROPS = 8;
const scale3 = (v: V3, f: number): V3 => [v[0] * f, v[1] * f, v[2] * f];

interface ParticlesProps {
  layer: Layer;
  file: AssetSource;
  height: number;
  grow: number;
  tint?: [string, string] | undefined;
  /** Goes on for ever: steam, fire, fountains. */
  endless?: boolean;
}
/** One layer of a recipe as an emitter of the engine. */
export function Particles({ layer, file, height, grow, tint = DEFAULT_TINT, endless = false }: ParticlesProps) {
  'use no memo'; // the engine changes the objects it is given: they must be new in every render
  const quality = useQuality();
  const colorOf = (name: string): string => (name === 'main' ? tint[0] : name === 'accent' ? tint[1] : name);
  const f = height * grow;
  const count = Math.max(1, Math.round(layer.count * Math.min(1, 0.25 + quality.particles)));
  const over = (layer.over ?? 0) * 1000;
  // the engine loses everything in a stream of less than about two in a second: such a stream drips, one after the other
  const drips = endless && (count * 1000) / over < 3;
  // the engine turns a fading picture dark instead of clear: only light fades, everything else grows, shrinks and is gone
  const middle = (layer.life[0] + layer.life[1]) * 500;
  const life: [number, number] = layer.shine ? [layer.life[0] * 1000, layer.life[1] * 1000] : [middle, middle];
  const longest = life[1];
  const [from, to] = [layer.size[0] * f, layer.size[1] * f];
  const width = Math.max(from, to);
  const flat = (metres: number): V3 => [Math.max(0.001, metres / width), Math.max(0.001, metres / width), 1];
  const spin = layer.spin ?? 0;
  const bang = layer.burst
    ? { position: [0, 0, 0] as V3, impulse: layer.burst * f, decelerationPeriod: longest * 0.8 }
    : undefined;
  return (
    <ViroParticleEmitter
      position={[0, (layer.height ?? 0.5) * height, 0]}
      duration={drips ? (over / count) * DROPS : endless ? 2000 : Math.max(300, over)}
      run
      loop={endless}
      // what does not travel with its source keeps the size of its first moment as its measure, so it cannot grow from nothing
      fixedToEmitter={!endless || !layer.shine}
      image={{
        source: file as { uri: string },
        width,
        height: width,
        ...(layer.shine ? { blendMode: 'Add' as const, bloomThreshold: 0.6 } : { blendMode: 'Alpha' as never }),
      }}
      spawnBehavior={{
        particleLifetime: life,
        maxParticles: count * 2 + 2,
        ...(over === 0 || drips
          ? {
              emissionBurst: [
                drips
                  ? { time: 0, min: 1, max: 1, cycles: DROPS, cooldownPeriod: over / count }
                  : { time: 0, min: count, max: count, cycles: 1 },
              ],
              emissionRatePerSecond: [0, 0] as [number, number],
            }
          : {
              emissionRatePerSecond: [Math.ceil((count * 1000) / over), Math.ceil((count * 1000) / over)] as [
                number,
                number,
              ],
            }),
        ...(layer.room
          ? { spawnVolume: { shape: 'box', params: scale3(layer.room, 2 * f), spawnOnSurface: false } }
          : {}),
      }}
      particleAppearance={{
        ...(layer.shine
          ? {
              opacity: {
                initialRange: [0, 0],
                factor: 'time',
                interpolation: [
                  { endValue: 1, interval: [0, life[0] * 0.15] },
                  { endValue: 0, interval: [life[0] * 0.6, longest] },
                ],
              },
              scale: {
                initialRange: [flat(from), flat(from)],
                factor: 'time',
                interpolation: [{ endValue: flat(to), interval: [0, longest] }],
              },
            }
          : {
              scale: {
                initialRange: [flat(0), flat(0)],
                factor: 'time',
                interpolation: [
                  { endValue: flat(from), interval: [0, longest * 0.12] },
                  { endValue: flat(to), interval: [longest * 0.12, longest * 0.72] },
                  { endValue: flat(0), interval: [longest * 0.72, longest] },
                ],
              },
            }),
        ...(spin
          ? {
              rotation: {
                initialRange: [-spin, spin],
                factor: 'time',
                interpolation: [{ endValue: spin, interval: [0, longest] }],
              },
            }
          : {}),
        color: { initialRange: [colorOf(layer.colors[0]), colorOf(layer.colors[1])] },
      }}
      particlePhysics={{
        velocity: { initialRange: [scale3(layer.speed[0], f), scale3(layer.speed[1], f)] },
        ...(layer.fall
          ? {
              acceleration: {
                initialRange: [
                  [0, -layer.fall * f, 0],
                  [0, -layer.fall * f, 0],
                ],
              },
            }
          : {}),
        ...(bang ? { explosiveImpulse: bang } : {}),
      }}
    />
  );
}
