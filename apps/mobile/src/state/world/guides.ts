/**
 * The three ways to move, each with its sensor behind one small interface. A guide listens to sensors, asks the walker
 * of @game/globe what a sample means and passes the answer on. It is made anew whenever mode or map change.
 */
import type { AgeBand, Vec2, WalkMode } from '@game/core';
import { BALANCE } from '@game/core';
import type { GlobeMap, WalkStep } from '@game/globe';
import { GpsWalker, StepWalker, StrollWalker } from '@game/globe';
import type { ClockService, CompassService, LocationService, StepService } from '../../contracts/services.ts';
import { meanHeading } from '../../services/shared/heading.ts';

export interface Guide {
  readonly mode: WalkMode;
  /** Time between two calls of beat(). */
  readonly beatMs: number;
  /** Called regularly while the app is in front. gapMs = time since the last call. */
  beat(now: number, gapMs: number): void;
  /** Stroll mode only. */
  goTo?(pos: Vec2): void;
  route?(): number[];
  /** Satellites: nothing useful has arrived for a while. */
  weak?(now: number): boolean;
  stop(): void;
}
export interface GuideDeps {
  clock: ClockService;
  steps: StepService;
  location: LocationService;
  compass: CompassService;
  ageBand: AgeBand;
  /** What the walker says about the last sample. */
  moved(step: WalkStep): void;
  /** Metres that were walked with the phone in the pocket, seen only now. */
  pocket(meters: number, ms: number): void;
  heading(deg: number): void;
}

const SECOND = 1_000;
/** After a break this long the app was asleep. */
const NAP_MS = 20 * SECOND;
/** The step counter of a phone needs some seconds to tell what happened during the nap. */
const WAKING_MS = 10 * SECOND;
const NO_FIX_MS = 20 * SECOND;

function stepGuide(map: GlobeMap, start: Vec2, deps: GuideDeps): Guide {
  const walker = new StepWalker(map, start, { ageBand: deps.ageBand, since: deps.clock.now() });
  let steps = 0;
  let heading = 0;
  let turns: number[] = [];
  let wakingUntil = 0;
  const stops = [
    deps.steps.watch((sample) => {
      steps += sample.steps;
    }),
    deps.compass.watch((deg) => {
      heading = deg;
      turns.push(deg);
      deps.heading(deg);
    }),
  ];
  return {
    mode: 'steps',
    beatMs: SECOND,
    beat(now, gapMs) {
      if (gapMs > NAP_MS) wakingUntil = now + WAKING_MS;
      // a sample without steps would close the nap, and the steps in the pocket would look like a sprint afterwards
      if (!steps && now < wakingUntil) return;
      wakingUntil = 0;
      const step = walker.push({ steps, headingDeg: meanHeading(turns) ?? heading, t: now });
      steps = 0;
      turns = [];
      if (step) deps.moved(step);
    },
    stop: () => stops.forEach((stop) => stop()),
  };
}

function gpsGuide(map: GlobeMap, deps: GuideDeps): Guide {
  const walker = new GpsWalker(map);
  let lastGood = deps.clock.now();
  let compassAt = Number.NEGATIVE_INFINITY;
  let nap: { from: number; steps: number; until: number } | null = null;
  let counting = false;
  const stops = [
    deps.location.watch((fix) => {
      const step = walker.push(fix);
      if (!step) return;
      lastGood = deps.clock.now();
      deps.moved(step);
      // the compass knows better where somebody looks who stands still
      if (step.meters > 0 && lastGood - compassAt > 5 * SECOND) deps.heading(step.headingDeg);
    }),
    deps.compass.watch((deg) => {
      compassAt = deps.clock.now();
      deps.heading(deg);
    }),
  ];
  let stopped = false;
  // satellites sleep while the phone is in the pocket, the step counter does not; never asks for it here
  void deps.steps.status().then((permission) => {
    if (permission !== 'granted' || stopped) return;
    counting = true;
    stops.push(
      deps.steps.watch(({ steps }) => {
        if (nap) nap.steps += steps;
      }),
    );
  });
  return {
    mode: 'gps',
    beatMs: SECOND,
    beat(now, gapMs) {
      if (counting && gapMs > NAP_MS) nap = { from: now - gapMs, steps: 0, until: now + WAKING_MS };
      if (!nap || (!nap.steps && now < nap.until)) return;
      if (nap.steps) deps.pocket(nap.steps * BALANCE.movement.strideM[deps.ageBand], now - nap.from);
      nap = null;
    },
    weak: (now) => now - lastGood > NO_FIX_MS,
    stop() {
      stopped = true;
      for (const stop of stops) stop();
    },
  };
}

function strollGuide(map: GlobeMap, start: Vec2, deps: GuideDeps): Guide {
  const walker = new StrollWalker(map, start);
  return {
    mode: 'stroll',
    // the figure walks across the screen, so it moves more often than a real phone reports steps
    beatMs: 100,
    beat(_now, gapMs) {
      const step = walker.tick(gapMs);
      if (!step) return;
      deps.moved(step);
      deps.heading(step.headingDeg);
    },
    goTo: (pos) => walker.goTo(pos),
    route: () => walker.route,
    stop: () => walker.stop(),
  };
}

export function createGuide(mode: WalkMode, map: GlobeMap, start: Vec2, deps: GuideDeps): Guide {
  if (mode === 'gps') return gpsGuide(map, deps);
  return mode === 'steps' ? stepGuide(map, start, deps) : strollGuide(map, start, deps);
}
