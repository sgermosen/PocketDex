/**
 * What a family hears on the way beside its music: its own steps on what lies below, and one sound of the world around. All of it stays far below
 * the music and below every answer to a touch, because the ears belong to the street. Pure.
 */
import type { GroundPattern, RealmTheme } from '@game/core';
import type { SoundId } from '@game/sound-factory/ids';
import type { AudioService } from '../../contracts/services.ts';
import type { Timers } from './timing.ts';
import { realTimers } from './timing.ts';

export interface Heard {
  id: Extract<SoundId, `footstep-${string}` | `weather-${string}`>;
  volume: number;
  rate: number;
}

/** A new ground does not compile before somebody has listened to it. */
const STEPS: Record<GroundPattern, Heard> = {
  quilt: { id: 'footstep-grass', volume: 0.3, rate: 0.8 },
  mown: { id: 'footstep-grass', volume: 0.33, rate: 1 },
  sand: { id: 'footstep-puddle', volume: 0.2, rate: 1 },
  check: { id: 'footstep-path', volume: 0.28, rate: 1 },
  tent: { id: 'footstep-path', volume: 0.25, rate: 0.94 },
  boards: { id: 'footstep-wood', volume: 0.24, rate: 1 },
  page: { id: 'footstep-wood', volume: 0.2, rate: 0.92 },
  drifts: { id: 'footstep-snow', volume: 0.29, rate: 1 },
};
/** A globe without a ground of its own is made of felt, like the quilt. */
export const stepOn = (floor: RealmTheme['floor']): Heard => STEPS[floor?.pattern ?? 'quilt'];

/** About equally loud over a whole minute: from one to the next nothing grows. */
const AROUND = {
  wind: { id: 'weather-wind', volume: 0.8, rate: 1 },
  rain: { id: 'weather-rain', volume: 0.7, rate: 1 },
  snow: { id: 'weather-snow', volume: 0.8, rate: 1 },
  birds: { id: 'weather-birds', volume: 0.65, rate: 1 },
  crickets: { id: 'weather-crickets', volume: 0.9, rate: 1 },
} satisfies Record<string, Heard>;
/** Where the sun stands when the picture lights its lanterns: `dark` in stage/globe/GlobeScene.tsx. */
const LANTERNS = 0.75;

export interface Surroundings {
  /** What falls or floats in the picture. */
  air: RealmTheme['particles'] | 'none';
  /** 0 = the walk has just begun, 1 = the sun is down, null = nobody is out and the globe sleeps. */
  sun: number | null;
  atEdge: boolean;
}
/** What falls from the sky is heard everywhere, and under a roof of stars it is always night. */
export function soundAround({ air, sun, atEdge }: Surroundings): Heard {
  if (air === 'rain' || air === 'snow') return AROUND[air];
  if (atEdge) return AROUND.wind;
  return sun === null || sun >= LANTERNS || air === 'stars' ? AROUND.crickets : AROUND.birds;
}

/** About where the glass begins to shimmer. The globe of a small child would have hardly any middle left with that. */
const EDGE = { meters: 70, share: 0.15 };
/** Whoever walks along the edge does not hear the wind come and go. */
const LEAVES = 1.4;
export function isAtEdge(fromMiddleM: number, radiusM: number, was: boolean): boolean {
  const begins = Math.min(EDGE.meters, radiusM * EDGE.share);
  return radiusM - fromMiddleM < begins * (was ? LEAVES : 1);
}

/** One foot after the other. The clip `walk` in stage/keeper/moves.ts has both on the ground twice in its round. */
export const STEP_S = 0.36;
/** The left foot and the right one are never quite the same. */
const FEET = [0.97, 1.03] as const;

const IN_MS = 1_800;
const OUT_MS = 700;
const FRAME_MS = 50;

export interface WalkSound {
  /** What is heard from now on. null = nothing: the globe is covered, a meeting begins, or somebody goes too fast to play. */
  hear(next: { step: Heard | null; around: Heard } | null): void;
  /** Whoever moves the keeper in the picture says so, for every frame. */
  walk(walking: boolean, seconds: number): void;
}

export function createWalkSound(audio: Pick<AudioService, 'play' | 'loop'>, timers: Timers = realTimers): WalkSound {
  let step: Heard | null = null;
  let wanted: Heard | null = null;
  let around: { sound: Heard; loop: ReturnType<AudioService['loop']>; level: number } | null = null;
  let frame: unknown = null;
  let since = 0;
  let foot: 0 | 1 = 0;

  /** The old sound goes before the new one comes: there is never more than one beside the music. */
  function fade(): void {
    frame = null;
    if (!around && wanted)
      around = { sound: wanted, level: 0, loop: audio.loop(wanted.id, { volume: 0, rate: wanted.rate }) };
    if (around) {
      const change = around.sound === wanted ? FRAME_MS / IN_MS : -FRAME_MS / OUT_MS;
      around.level = Math.min(1, Math.max(0, around.level + change));
      // squared: for the ear it begins and ends gently
      around.loop.set({ volume: around.sound.volume * around.level ** 2 });
      if (around.level === 0) {
        around.loop.stop();
        around = null;
      }
    }
    goOn();
  }
  function goOn(): void {
    const isDone = around ? around.sound === wanted && around.level === 1 : wanted === null;
    if (!isDone && frame === null) frame = timers.set(fade, FRAME_MS);
  }

  return {
    hear(next) {
      step = next?.step ?? null;
      wanted = next?.around ?? null;
      goOn();
    },
    walk(walking, seconds) {
      since = walking && step ? since + seconds : 0;
      if (!step || since < STEP_S) return;
      since -= STEP_S;
      foot = foot === 0 ? 1 : 0;
      audio.play(step.id, { volume: step.volume, rate: step.rate * FEET[foot] });
    },
  };
}

/** How long the flat globe lets its keeper glide to a new place: `STEP_MS` in stage/flat/place.ts. */
const GLIDE = { shortest: 150, longest: 900 };
/** Metres per second. Slower than this the keeper of the 3D picture lifts no foot either: `STARTS` in stage/globe/follow.ts. */
const SETS_OUT = 0.42;
/** For the picture that has no frames: a clock takes the steps for as long as the keeper is on its way. */
export function createGlide(walk: WalkSound['walk'], now: () => number, timers: Timers = realTimers) {
  let last = now();
  let arrives = 0;
  let clock: unknown = null;
  function step(): void {
    clock = null;
    const walking = now() < arrives;
    walk(walking, STEP_S);
    if (walking) goOn();
  }
  function goOn(): void {
    if (clock === null) clock = timers.set(step, STEP_S * 1_000);
  }
  return {
    /** The keeper has a new place, so many metres away. */
    go(metres: number): void {
      const since = now() - last;
      last = now();
      const lasts = Math.min(GLIDE.longest, Math.max(GLIDE.shortest, since * 1.1));
      if (metres / (lasts / 1_000) < SETS_OUT) return;
      arrives = last + lasts;
      goOn();
    },
    stop(): void {
      if (clock !== null) timers.clear(clock);
      clock = null;
      walk(false, 0);
    },
  };
}
