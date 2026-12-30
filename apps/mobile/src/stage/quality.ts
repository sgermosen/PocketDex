/** How much the phone can do. Measured for a few seconds on the globe, lowered by the battery saver. */
export type QualityLevel = 'high' | 'normal' | 'low';

export interface Quality {
  level: QualityLevel;
  /** Pixels of the shadow map, 0 = only the soft spot under each figure. */
  shadowMap: number;
  bloom: boolean;
  /** Factor for the number of particles. */
  particles: number;
  /** Creatures that move at the same time. The others sit or sleep. */
  lively: number;
  /** Metres around the player that are built with all details. */
  viewM: number;
  /** null = as fast as the screen. */
  fps: number | null;
}

const LEVELS: Record<QualityLevel, Quality> = {
  high: { level: 'high', shadowMap: 2048, bloom: true, particles: 1, lively: 25, viewM: 190, fps: null },
  normal: { level: 'normal', shadowMap: 1024, bloom: true, particles: 0.65, lively: 14, viewM: 150, fps: null },
  low: { level: 'low', shadowMap: 0, bloom: false, particles: 0.35, lively: 7, viewM: 110, fps: null },
};
const STEPS: QualityLevel[] = ['low', 'normal', 'high'];

export function qualityFor(measured: QualityLevel, wishes: { batterySaver: boolean; calmMotion: boolean }): Quality {
  const level = wishes.batterySaver && measured === 'high' ? 'normal' : measured;
  const base = LEVELS[level];
  return {
    ...base,
    particles: base.particles * (wishes.calmMotion ? 0.3 : 1) * (wishes.batterySaver ? 0.6 : 1),
    bloom: base.bloom && !wishes.batterySaver,
    fps: wishes.batterySaver ? 30 : null,
  };
}

const WARM_UP = 40;
const SAMPLE = 150;
/** Milliseconds per frame. Phones with a faster screen simply stay below. */
const TOO_SLOW = 24;
const EASY = 17.5;
/** Seconds for one frame. This is no picture that moves any more, and nobody needs 150 of them to know it. One alone is a hiccup. */
const CRAWLS = 0.2;
const IN_A_ROW = 8;

/**
 * Give it the time of every frame. It answers once with a better level, or null when the level fits. The slowest tenth decides,
 * because a child sees the stutter and not the average. undisturbed = false while models or the map arrive: every phone is slow then,
 * so these frames do not count, and the next ones only after a new warm-up. full = false in a set with little in it: that says nothing
 * about the globe, unless the phone crawls already here.
 */
export function createMeter(level: QualityLevel) {
  let frames = 0;
  let crawling = 0;
  let sample: number[] = [];
  let done = false;
  return {
    push(dt: number, undisturbed = true, full = true): QualityLevel | null | undefined {
      if (done) return undefined;
      crawling = undisturbed && dt >= CRAWLS ? crawling + 1 : 0;
      if (crawling === IN_A_ROW) {
        done = true;
        return level === 'low' ? null : 'low';
      }
      if (!undisturbed) frames = 0;
      if (!full || !undisturbed || ++frames <= WARM_UP || dt > 0.5) return undefined;
      sample.push(dt * 1000);
      if (sample.length < SAMPLE) return undefined;
      done = true;
      sample.sort((a, b) => a - b);
      const slow = sample[Math.floor(SAMPLE * 0.9)]!;
      sample = [];
      const step = slow > TOO_SLOW * 1.8 ? -2 : slow > TOO_SLOW ? -1 : slow <= EASY ? 1 : 0;
      const better = STEPS[Math.min(2, Math.max(0, STEPS.indexOf(level) + step))]!;
      return better === level ? null : better;
    },
  };
}
