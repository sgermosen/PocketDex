/** How much the phone can do. Measured on the globe, lowered by a hot phone and by the battery saver. */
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
  /** The most triangles of the whole map together: ground, streets, houses, trees. */
  mapTriangles: number;
  /**
   * Smooth edges. The engine asks for it only when its view is made (react-viro 3.6: a later value is stored and never read, on both systems),
   * so it counts from the next view on: after the real room, or at the next start, which begins with the level that is remembered.
   */
  multisampling: boolean;
  /** null = as fast as the screen. */
  fps: number | null;
}

const LEVELS: Record<QualityLevel, Omit<Quality, 'level' | 'fps'>> = {
  high: {
    shadowMap: 2048,
    bloom: true,
    particles: 1,
    lively: 25,
    viewM: 190,
    mapTriangles: 150_000,
    multisampling: true,
  },
  normal: {
    shadowMap: 1024,
    bloom: true,
    particles: 0.65,
    lively: 14,
    viewM: 150,
    mapTriangles: 110_000,
    multisampling: true,
  },
  low: {
    shadowMap: 0,
    bloom: false,
    particles: 0.35,
    lively: 7,
    viewM: 110,
    mapTriangles: 60_000,
    multisampling: false,
  },
};
const STEPS: QualityLevel[] = ['low', 'normal', 'high'];

export interface Wishes {
  /** Our own switch, or the one of the phone for all apps. */
  savesPower: boolean;
  calmMotion: boolean;
}
/**
 * The engine draws every picture of the screen, whatever we ask for: `fps` only rests our own steps. So whoever wants to save power gets the
 * level in which there is less to draw.
 */
export function qualityFor(measured: QualityLevel, { savesPower, calmMotion }: Wishes): Quality {
  const level = savesPower ? 'low' : measured;
  const base = LEVELS[level];
  return {
    ...base,
    level,
    particles: base.particles * (calmMotion ? 0.3 : 1) * (savesPower ? 0.6 : 1),
    fps: savesPower ? 30 : null,
  };
}

/** What the view of the engine is told. */
export const viewOf = ({ bloom, shadowMap, multisampling }: Quality) => ({
  bloomEnabled: bloom,
  shadowsEnabled: shadowMap > 0,
  multisamplingEnabled: multisampling,
});
/** What the builder of the map is told. */
export const mapOf = ({ viewM, mapTriangles }: Quality) => ({ detailM: viewM, maxTriangles: mapTriangles });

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

/** Seconds between two looks at a phone that has its level. Most phones are cool when a walk begins and warm in the middle of it. */
const REST_S = 180;
/** One bad look may be another app that is being installed. The second one follows soon: a hot phone shall not wait. */
const AGAIN_S = 30;
const BAD_IN_A_ROW = 2;

/**
 * Goes on where the meter ends: gives the next lower level to a phone that has become too slow for its own, and never a higher one. Up and
 * down would be seen. `interrupted` = the set was not in front for a while.
 */
export function createCare(level: QualityLevel) {
  let rest = REST_S;
  let bad = 0;
  let meter: ReturnType<typeof createMeter> | null = null;
  return {
    push(dt: number, undisturbed = true, full = true): QualityLevel | undefined {
      if (level === 'low' || !full) return undefined;
      if (!meter) {
        // after a pause of the whole app one frame has taken minutes
        rest -= Math.min(dt, 1);
        if (rest > 0) return undefined;
        meter = createMeter(level);
      }
      const answer = meter.push(dt, undisturbed);
      if (answer === undefined) return undefined;
      meter = null;
      const slower = answer !== null && STEPS.indexOf(answer) < STEPS.indexOf(level);
      bad = slower ? bad + 1 : 0;
      rest = slower ? AGAIN_S : REST_S;
      return bad === BAD_IN_A_ROW ? STEPS[STEPS.indexOf(level) - 1] : undefined;
    },
    interrupted(): void {
      if (meter) meter = createMeter(level);
    },
  };
}

/** What stays on this phone of its level. */
export interface Remembered {
  version: string;
  level: QualityLevel;
}
/** The level of the last start. A new version of the app may be faster or slower, so it measures anew. */
export function levelFrom(saved: unknown, version: string): QualityLevel | null {
  const known = saved as Partial<Remembered> | null | undefined;
  return known?.version === version && STEPS.includes(known.level as QualityLevel) ? known.level! : null;
}
