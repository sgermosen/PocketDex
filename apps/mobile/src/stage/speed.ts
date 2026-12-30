/**
 * What the time of many frames says about a phone, and the lines that a person copies into the sheet of apps/mobile/README.md. The limits stand in
 * docs/ARCHITECTURE.md, 9. Pure. Nothing of it is ever sent: the page `speed` of the gallery shows it, and that is all.
 */

/** A child sees a frame that takes longer than this as a jump. */
const LONG_MS = 100;

export interface Speed {
  /** Nine of ten frames were faster. Milliseconds. */
  slowTenth: number;
  middle: number;
  /** How many frames were above a tenth of a second. */
  long: number;
  frames: number;
}
/** Milliseconds of every frame. null = nothing was drawn. */
export function summary(frames: readonly number[]): Speed | null {
  if (frames.length === 0) return null;
  const sorted = [...frames].sort((a, b) => a - b);
  const at = (share: number): number => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!;
  return {
    slowTenth: at(0.9),
    middle: at(0.5),
    long: frames.filter((ms) => ms > LONG_MS).length,
    frames: frames.length,
  };
}

export interface SceneSpeed {
  name: string;
  /** From the wish to the open curtain, in milliseconds. */
  opens: number;
  /** Until the last model and the last piece of the map were there. null = not within the time that the page waits. */
  whole: number | null;
  /** The longest moment meanwhile in which no finger would have been answered. */
  stuck: number;
  speed: Speed | null;
}
export interface TownSpeed {
  radiusM: number;
  /** Work without the pauses, in milliseconds. */
  work: number;
  /** The longest piece of it. */
  longest: number;
}

const ms = (value: number): string => `${Math.round(value)} ms`;
const seconds = (value: number | null): string => (value === null ? '–' : `${(value / 1000).toFixed(1)} s`);

export const lineOfScene = ({ name, opens, whole, stuck, speed }: SceneSpeed): string =>
  [
    `${name}: slowest tenth ${speed ? ms(speed.slowTenth) : '–'}, middle ${speed ? ms(speed.middle) : '–'}`,
    `${speed?.long ?? '–'} of ${speed?.frames ?? 0} above ${LONG_MS} ms`,
    `opens ${seconds(opens)}, whole ${seconds(whole)}, stuck ${ms(stuck)}`,
  ].join(' | ');
export const lineOfTown = ({ radiusM, work, longest }: TownSpeed): string =>
  `Map of ${radiusM} m: ${seconds(work)} of work, longest piece ${ms(longest)}`;

/** What the phone tells about its start and its memory. Not every engine knows both. */
interface Told {
  rnStartupTiming?: { startTime?: number | null; endTime?: number | null };
  memory?: { usedJSHeapSize?: number | null };
}
export function linesOfPhone({ rnStartupTiming, memory }: Told): string[] {
  const { startTime, endTime } = rnStartupTiming ?? {};
  const used = memory?.usedJSHeapSize;
  return [
    `JavaScript starts in ${seconds(startTime != null && endTime != null ? endTime - startTime : null)}`,
    `Memory of JavaScript: ${used ? `${Math.round(used / 1024 ** 2)} MB` : '–'}`,
  ];
}
