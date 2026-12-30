/**
 * The player inside the globe. Connects sensors with the walkers of @game/globe, turns their metres into commands and
 * looks around once a second. Positions live in this memory only.
 */
import type { AtlasPack, PlayerState, Ring, Vec2, WalkMode } from '@game/core';
import { BALANCE } from '@game/core';
import type { GlobeMap, Neighbour, PlacedGlobe, Steps, WalkStep, WellPlace } from '@game/globe';
import { globeMapSteps, meadowSteps, neighbours, wellsNear } from '@game/globe';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { Services } from '../../contracts/services.ts';
import type { DeviceStore, GameStore, WorldStore } from '../../contracts/state.ts';
import type { Timers } from '../../services/shared/timing.ts';
import { realTimers, sleep } from '../../services/shared/timing.ts';
import type { Guide } from './guides.ts';
import { createGuide } from './guides.ts';

export interface WorldDeps {
  services: Pick<Services, 'clock' | 'steps' | 'location' | 'compass'>;
  game: StoreApi<GameStore>;
  device: StoreApi<DeviceStore>;
  timers?: Timers;
}
export interface World {
  store: StoreApi<WorldStore>;
  /** Draws the map at once. Only for tests: a globe of two kilometres holds an old phone for seconds. */
  setMap(globe: PlacedGlobe | null, packs: AtlasPack[]): void;
  /**
   * Draws the map in small pieces, and shows the old one until the new one is finished. False: something newer came in between, or `isWanted`
   * said no at the end.
   */
  drawMap(globe: PlacedGlobe | null, packs: AtlasPack[], isWanted?: () => boolean): Promise<boolean>;
  /** The app goes to the background and comes back. */
  pause(): void;
  resume(): void;
  /** Runs by itself all the time. Tests call it when their clock is faster than the timers of the phone. */
  beat(): void;
}

const FLUSH_MS = 5_000;
const LOOK_MS = 1_000;
const LOOK_SAVING_MS = 3_000;
/** The figure keeps its walking animation this long after the last step. */
const STEP_LASTS_MS = 2_500;
/** Standing still is measured over this time. Step counters of phones answer with a delay. */
const CALM_MS = 4_000;
/** The map is drawn in slices like this. In the pause between two of them a finger is heard and a picture appears. */
const SLICE_MS = 8;
const PAUSE_MS = 4;

const sameNear = (a: Neighbour[], b: Neighbour[]): boolean =>
  a.length === b.length && a.every((x, i) => x.key === b[i]!.key && x.hidden === b[i]!.hidden && x.pos === b[i]!.pos);
const sameWells = (a: WellPlace[], b: WellPlace[]): boolean =>
  a.length === b.length &&
  a.every((x, i) => x.key === b[i]!.key && x.restsUntil === b[i]!.restsUntil && x.pos === b[i]!.pos);
/** The invented meadow has no source. Real feet must never follow its paths, because they lead across real streets. */
const hasStreets = (map: GlobeMap | null): boolean => Boolean(map?.attribution);
/** Everything in the player that decides who can be met and where water is. */
const sameSurroundings = (a: PlayerState, b: PlayerState): boolean =>
  a.claims === b.claims &&
  a.personal === b.personal &&
  a.walkWell === b.walkWell &&
  a.seeds === b.seeds &&
  a.realm === b.realm &&
  a.finder === b.finder;

export function createWorld({ services, game, device, timers = realTimers }: WorldDeps): World {
  let guide: Guide | null = null;
  let timer: unknown = null;
  let paused = false;
  let starts = 0;
  /** The newest start, until it knows whether it may. */
  let starting = Promise.resolve();
  let lastBeat = 0;
  let lastLook = 0;
  let lastFlush = 0;
  let lastStep = Number.NEGATIVE_INFINITY;
  let owed: { meters: number; ms: number; ring: Ring } | null = null;
  let ring: Ring = 0;
  /** What the player moved in the last seconds, to tell walking from standing. */
  let lately: Array<{ t: number; meters: number }> = [];

  const now = (): number => services.clock.now();
  const show = (change: Partial<WorldStore>): void => store.setState(change);

  function stepsOf(globe: PlacedGlobe | null, packs: AtlasPack[]): Steps<GlobeMap> {
    if (!globe) return meadowSteps();
    // the family's rules for this phone may be stricter than the globe that a QR code has brought
    const radiusM = Math.min(globe.radiusM, game.getState().player.safety.radiusM);
    return packs.length ? globeMapSteps({ ...globe, radiusM }, packs) : meadowSteps({ ...globe, radiusM });
  }

  /** Only the newest order for a map counts. */
  let orders = 0;
  let drawing: Promise<boolean> | null = null;
  function drawMap(globe: PlacedGlobe | null, packs: AtlasPack[], isWanted = () => true): Promise<boolean> {
    const mine = ++orders;
    const draw = async (): Promise<boolean> => {
      const steps = stepsOf(globe, packs);
      for (;;) {
        const until = performance.now() + SLICE_MS;
        let step = steps.next();
        while (!step.done && performance.now() < until) step = steps.next();
        if (step.done) {
          if (!isWanted()) return false;
          use(step.value, packs.length > 0);
          return true;
        }
        await sleep(PAUSE_MS, timers);
        if (mine !== orders) return false;
      }
    };
    const job = draw().finally(() => {
      if (drawing === job) drawing = null;
    });
    drawing = job;
    return job;
  }

  function use(map: GlobeMap, hasPacks: boolean): void {
    const old = store.getState().map;
    const running = guide?.mode;
    if (running) end();
    const elsewhere = old?.globe.salt !== map.globe.salt;
    show({ map, near: [], wells: [], ...(elsewhere ? { pos: { x: 0, y: 0 } } : {}) });
    // a globe at another place: its streets are still on their way, and useSensors begins again when they are here. Or the streets are here,
    // and too few places are left on them
    const lost = running === 'gps' && !hasStreets(map) && (elsewhere || hasPacks);
    if (lost) show({ sensors: 'noMap', moving: false, route: [] });
    if (running && !lost) begin(running);
    else look();
  }

  // ---------------------------------------------------------------- metres

  function flush(): void {
    const walk = owed;
    owed = null;
    lastFlush = now();
    const { player, run } = game.getState();
    // looking around on the map is always possible; metres count from the handshake to the campfire
    if (!walk || !player.outing || !guide) return;
    const meters = Math.round(walk.meters * 10) / 10;
    if (meters > 0)
      run({ type: 'walk', meters, ms: Math.max(1, Math.round(walk.ms)), mode: guide.mode, ring: walk.ring });
  }
  /** The server believes no walk that took longer than pocketMs. After a long afternoon in the pocket all metres count, not all minutes. */
  function owe(meters: number, ms: number, where: Ring): void {
    if (owed && owed.ring !== where) flush();
    const time = Math.min((owed?.ms ?? 0) + ms, BALANCE.trust.pocketMs);
    owed = { meters: (owed?.meters ?? 0) + meters, ms: time, ring: where };
  }

  function moved(step: WalkStep): void {
    const { pos, tooFast, outside } = store.getState();
    ring = step.ring;
    const shifted = Math.hypot(pos.x - step.pos.x, pos.y - step.pos.y);
    if (step.meters > 0) {
      lastStep = now();
      owe(step.meters, step.ms, step.ring);
    }
    // satellites confirm their metres in pieces of ten, long after they were walked; the figure moves with every fix
    const moved = guide?.mode === 'gps' ? shifted : step.meters;
    if (moved > 0) lately.push({ t: now(), meters: moved });
    if (shifted > 0 || tooFast !== step.tooFast || outside !== step.outside) {
      if (shifted > 0.05) lastStep = now();
      show({ pos: step.pos, tooFast: step.tooFast, outside: step.outside });
    }
  }

  /** On the sofa everybody is calm. */
  function isCalm(t: number): boolean {
    if (guide?.mode === 'stroll') return true;
    if (store.getState().tooFast) return false;
    lately = lately.filter((x) => t - x.t < CALM_MS);
    const meters = lately.reduce((sum, x) => sum + x.meters, 0);
    return meters / (CALM_MS / 1_000) < BALANCE.movement.playBelowKmh / 3.6;
  }

  // ---------------------------------------------------------------- who is around

  function look(): void {
    lastLook = now();
    const { map, pos, near, wells } = store.getState();
    const { phase, player, content } = game.getState();
    if (!map || phase !== 'playing') return;
    const clock = { now: now(), tz: services.clock.tz() };
    const nextNear = neighbours(map, player, content, clock, pos);
    const nextWells = wellsNear(map, player, clock.now, pos);
    const change: Partial<WorldStore> = {};
    if (!sameNear(near, nextNear)) change.near = nextNear;
    if (!sameWells(wells, nextWells)) change.wells = nextWells;
    if (change.near || change.wells) show(change);
  }

  function beat(): void {
    if (timer !== null) timers.clear(timer);
    timer = null;
    if (!guide || paused) return;
    const t = now();
    const gap = Math.max(0, t - lastBeat);
    lastBeat = t;
    guide.beat(t, gap);
    if (owed && t - lastFlush >= FLUSH_MS) flush();
    if (t - lastLook >= (device.getState().settings.batterySaver ? LOOK_SAVING_MS : LOOK_MS)) {
      look();
      const change: Partial<WorldStore> = {};
      const { moving, sensors, route } = store.getState();
      const weak = guide.weak?.(t) ?? false;
      if ((sensors === 'weak') !== weak) change.sensors = weak ? 'weak' : 'ok';
      const nextRoute = guide.route?.() ?? [];
      if (nextRoute.length || route.length) change.route = nextRoute;
      if (moving && t - lastStep >= STEP_LASTS_MS) change.moving = false;
      if (Object.keys(change).length) show(change);
    }
    if (!store.getState().moving && t - lastStep < STEP_LASTS_MS) show({ moving: true });
    const calm = isCalm(t);
    if (calm !== store.getState().calm) show({ calm });
    schedule();
  }
  function schedule(): void {
    if (timer === null && guide && !paused) timer = timers.set(beat, guide.beatMs);
  }

  // ---------------------------------------------------------------- start and stop

  function begin(mode: WalkMode): void {
    const { map, pos } = store.getState();
    if (!map) return;
    guide?.stop();
    guide = createGuide(mode, map, pos, {
      ...services,
      ageBand: game.getState().player.profile.ageBand,
      moved,
      pocket: (meters, ms) => owe(meters, ms, ring),
      heading: (headingDeg) => show({ headingDeg }),
    });
    lastBeat = lastFlush = now();
    look();
    schedule();
  }
  function end(): void {
    starts++;
    if (owed) flush();
    guide?.stop();
    guide = null;
    if (timer !== null) timers.clear(timer);
    timer = null;
  }

  const store = createStore<WorldStore>()((set, get) => ({
    map: null,
    mode: 'steps',
    pos: { x: 0, y: 0 },
    headingDeg: 0,
    moving: false,
    outside: false,
    tooFast: false,
    calm: true,
    near: [],
    wells: [],
    route: [],
    sensors: 'idle',
    askable: false,
    start(mode, { ask } = { ask: true }) {
      end();
      const mine = starts;
      lately = [];
      set({
        mode,
        moving: false,
        tooFast: false,
        calm: true,
        outside: false,
        route: [],
        sensors: 'idle',
        askable: false,
      });
      const go = async (): Promise<void> => {
        const { safety } = game.getState().player;
        if (!safety.modes[mode]) return set({ sensors: 'denied' });
        if (mode === 'gps' && !(device.getState().region === 'ready' && hasStreets(get().map)))
          return set({ sensors: 'noMap' });
        if (mode !== 'stroll') {
          const sensor = mode === 'gps' ? services.location : services.steps;
          let permission = await sensor.status();
          if (permission === 'unasked' && ask) {
            if (mine === starts) set({ sensors: 'asking' });
            permission = await sensor.request();
          }
          if (mine !== starts) return;
          if (permission !== 'granted') return set({ sensors: 'denied', askable: permission === 'unasked' });
        }
        while (!get().map) {
          await (drawing ?? drawMap(device.getState().globe, []));
          if (mine !== starts) return;
        }
        set({ sensors: 'ok' });
        begin(mode);
      };
      // the screen and somebody else may both ask while the first map is being drawn: then both wait for the later one
      const job: Promise<void> = go().then(() => (mine === starts || starting === job ? undefined : starting));
      starting = job;
      return job;
    },
    stop() {
      starting = Promise.resolve();
      end();
      set({ sensors: 'idle', moving: false, calm: true, route: [] });
    },
    strollTo(pos: Vec2) {
      if (!guide?.goTo) return;
      guide.goTo(pos);
      set({ route: guide.route?.() ?? [] });
    },
  }));

  game.subscribe((next, previous) => {
    if (
      next.phase === 'playing' &&
      store.getState().map &&
      (next.content !== previous.content || !sameSurroundings(next.player, previous.player))
    )
      look();
  });

  return {
    store,
    setMap(globe, packs) {
      orders++;
      const steps = stepsOf(globe, packs);
      let step = steps.next();
      while (!step.done) step = steps.next();
      use(step.value, packs.length > 0);
    },
    drawMap,
    pause() {
      if (paused) return;
      paused = true;
      if (owed) flush();
      if (timer !== null) timers.clear(timer);
      timer = null;
    },
    resume() {
      if (!paused) return;
      paused = false;
      look();
      schedule();
    },
    beat,
  };
}
