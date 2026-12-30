/** The clock and the battery of the phone lie on the upper edge of our picture. Is it light there, so that they need dark letters? */
import { useEffect, useSyncExternalStore } from 'react';
import type { Pose, Screen } from '../camera/shots.ts';
import { smooth } from '../math.ts';
import type { Mood } from './moods.ts';
import { lightness, mixHex } from './moods.ts';

const RAD = Math.PI / 180;
/** The letters stand a little below the edge. */
const AT = 0.95;

/** How light the sky, or the haze above the ground, is there: 0 = black, 1 = white. The same mixture as `skyFragment` paints. */
export function lightAtTheEdge(mood: Mood, { rotation, fov }: Pick<Pose, 'rotation' | 'fov'>, screen: Screen): number {
  const { height, width } = screen;
  const half = (Math.tan((fov * RAD) / 2) * height) / Math.max(height, width);
  const up = Math.sin(rotation[0] * RAD + Math.atan(half * AT));
  const { reach, low, top } = mood.sky;
  const haze = mixHex(mood.fog.color, low, smooth(-0.02, 0.24 * reach, up));
  return lightness(mixHex(haze, top, smooth(0.1 * reach, 0.8 * reach, up)));
}

/** White letters can be read up to here. A picture that is about as light as this does not make the clock blink: see `settle`. */
const LIGHT = 0.36;
const NEARLY = 0.06;

/** Something that is painted over the whole picture, up to the edge: the Mist or the night of a game. */
export interface EdgeCover {
  /** How light it is itself: 0 = black, 1 = white. */
  light: number;
  /** How much of the picture it hides: 0 = nothing, 1 = all of it. */
  share: number;
}

let light = false;
let picture = 0;
const covers = new Set<EdgeCover>();
const listeners = new Set<() => void>();
function decide(): void {
  const now = [...covers].reduce((below, cover) => below + (cover.light - below) * cover.share, picture);
  const next = now > LIGHT + (light ? -NEARLY : 0);
  if (next === light) return;
  light = next;
  for (const tell of listeners) tell();
}
export const upperEdge = {
  /** How light the picture of the stage is there now, or the painted sky where nobody can see a stage. */
  settle(now: number): void {
    picture = now;
    decide();
  },
  /** Stays until the answer is called. */
  cover(by: EdgeCover): () => void {
    const cover = { ...by };
    covers.add(cover);
    decide();
    return () => {
      if (covers.delete(cover)) decide();
    };
  },
  isLight: (): boolean => light,
  onChange(tell: () => void): () => void {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  },
};
export const useLightEdge = (): boolean =>
  useSyncExternalStore(upperEdge.onChange, upperEdge.isLight, upperEdge.isLight);

/** For whoever paints over the whole picture. The engine knows nothing of it, and without a word nobody could read the clock any more. */
export function useOverTheEdge({ light, share }: EdgeCover): void {
  useEffect(() => (share > 0 ? upperEdge.cover({ light, share }) : undefined), [light, share]);
}
