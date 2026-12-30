/**
 * globalThis.__game: everything an automated test needs to play. Only part of bundles with EXPO_PUBLIC_HARNESS=1.
 * Positions are allowed here because the phone and its place are invented.
 */
import type { Command, Creature, Grant, PersonalSpawn, PlayerState, Result, SpeciesId, WalkMode } from '@game/core';
import { BALANCE, clockOfDay, DAY, distance, effectOn, isEventActive, MINUTE } from '@game/core';
import { newSalt } from '@game/globe';
import { Linking, Platform } from 'react-native';
import type { Nav, ScreenId } from '../contracts/nav.ts';
import type { Permission } from '../contracts/services.ts';
import type { StageCue, StageScene, StageTap } from '../contracts/stage.ts';
import { grownUpGate } from '../services/grown-up/gate.ts';
import { airplane } from '../services/harness/airplane.ts';
import { pretendBattery } from '../services/harness/battery.ts';
import { pretendCodes } from '../services/harness/codes.ts';
import { diary } from '../services/harness/diary.ts';
import { grownUpAnswer } from '../services/harness/grown-up.ts';
import type { PretendRoom } from '../services/harness/room.ts';
import { pretendRoom } from '../services/harness/room.ts';
import type { Decision } from '../services/harness/sandbox-store.ts';
import { sandboxTill } from '../services/harness/sandbox-store.ts';
import type { WalkOptions } from '../services/harness/simulation.ts';
import { simulation } from '../services/harness/simulation.ts';
import { backstage, services } from '../services/index.ts';
import { batteryOf } from '../services/shared/battery.ts';
import { cameraNow } from '../stage/camera/now.ts';
import { rig } from '../stage/camera/rig.ts';
import type { Astray } from '../stage/camera/seen.ts';
import { astray } from '../stage/camera/seen.ts';
import type { Margins } from '../stage/camera/shots.ts';
import { NO_MARGINS } from '../stage/camera/shots.ts';
import { director } from '../stage/director.ts';
import { mapWork } from '../stage/globe/MapLayer.tsx';
import { stageApi } from '../stage/hooks.ts';
import { upperEdge } from '../stage/look/upper-edge.ts';
import { loop } from '../stage/loop.ts';
import type { QualityLevel } from '../stage/quality.ts';
import { touchables } from '../stage/targets.ts';
import { measured } from '../stage/use-quality.ts';
import { engine, payments, useDevice, useGame, useParty, useSession, useWorld } from '../state/index.ts';
import { testing } from '../state/testing.ts';
import { pretendKeyboard } from '../ui/keyboard.ts';
// a phone has another file for this, so the import has no ending
import { setLetters } from '../ui/text/letters';
import { ears } from './ears.ts';
import type { Air } from './registry.ts';
import { debugTargets, useDebugWeather } from './registry.ts';

/** The scene that a test has asked for. It wins over the screens until it is taken away. */
let rehearsal: ReturnType<typeof director.wish> | null = null;
const touched: StageTap[] = [];

const pause = (ms = 0): Promise<void> => new Promise((done) => setTimeout(done, ms));
const clock = simulation.clock;
const localTime = (): string => new Date(clock.now() + clock.tz() * MINUTE).toISOString().slice(0, 16);

/** Moves the clock in small steps, so that nothing that happens on the way is left out. */
async function passTime(ms: number): Promise<void> {
  const step = MINUTE / 2;
  for (let left = ms, i = 1; left > 0; left -= step, i++) {
    simulation.skip(Math.min(step, left));
    engine.game.beat(true);
    engine.world.beat();
    if (i % 20 === 0) await pause();
  }
  await pause();
}

async function setTime(time: string): Promise<void> {
  simulation.setTime(time);
  engine.game.beat(false);
  engine.world.beat();
  await pause();
}

export const controls = {
  /** The first screen can be chosen: the phone was read. */
  ready: (): boolean => useGame.getState().phase !== 'loading',

  // ---------------------------------------------------------------- moving

  /**
   * Walks with steps, compass and satellites, much faster than in reality. heading: 0 = north, 90 = east.
   * Metres count only after the handshake (command 'outing.start') and while a way to walk is on.
   */
  async walk(metres: number, heading?: number, options?: WalkOptions): Promise<void> {
    // A slow machine draws the globe for the first time when the test has already begun to walk. Still without a walk, that screen switches off what
    // move() has switched on, and a moment later on again
    for (let i = 0; i < 100 && useWorld.getState().sensors === 'idle'; i++) await pause(50);
    if (useWorld.getState().sensors === 'idle')
      throw new Error("Nobody counts the steps yet: open the screen 'globe', or call await g.move('steps')");
    if (useWorld.getState().mode === 'stroll') return controls.stroll(metres, heading ?? simulation.heading());
    simulation.stride(BALANCE.movement.strideM[useGame.getState().player.profile.ageBand]);
    await simulation.walk(metres, heading, options);
    // the last steps leave with the next beat
    simulation.skip(1_000);
    engine.world.beat();
    await pause();
  },
  async stroll(metres: number, heading = 0): Promise<void> {
    const { pos } = useWorld.getState();
    const rad = (heading * Math.PI) / 180;
    await controls.strollTo(pos.x + Math.sin(rad) * metres, pos.y + Math.cos(rad) * metres);
  },
  /** Stroll mode: goes to a place of the map and waits for the arrival. */
  async strollTo(x: number, y: number): Promise<void> {
    useWorld.getState().strollTo({ x, y });
    for (let i = 1; i < 4_000; i++) {
      simulation.skip(500);
      engine.world.beat();
      if (i % 20 === 0) await pause();
      if (i > 4 && !useWorld.getState().moving) break;
    }
  },
  stop: (): void => simulation.stop(),
  turn: (heading: number): void => simulation.turn(heading),
  /**
   * Changes the way to walk. For guests it is allowed first, as a grown-up would do in the parent area. 'gps' also
   * needs a globe with its map: await place() before.
   */
  move(mode: WalkMode): Promise<void> {
    const { modes } = useGame.getState().player.safety;
    if (!modes[mode])
      controls.run({ type: 'safety.update', patch: { modes: { ...modes, [mode]: true } } }, { parent: true });
    return useWorld.getState().start(mode);
  },
  /** Places a globe where the pretend phone is. With the development server around it is a whole invented town. */
  async place(radiusM: number = BALANCE.reach.defaultGlobeM): Promise<void> {
    controls.parent(true);
    await useDevice
      .getState()
      .placeGlobe({ center: simulation.whereabouts(), radiusM, salt: newSalt((n) => backstage.random(n)) });
  },

  // ---------------------------------------------------------------- time

  time: localTime,
  /** Local time of the pretend phone: '16:30' (the next one), '2026-10-31T17:00', or with its place in the world '2027-08-02T10:00+02:00'. Not playing time. */
  setTime,
  now: (): number => clock.now(),
  /** Playing time passes. 600000 = ten minutes. */
  passTime,
  /** Jumps to the first day of a festival. */
  async festival(id: string): Promise<string> {
    const event = useGame.getState().content.events.find((e) => e.id === id);
    if (!event)
      throw new Error(
        `Unknown festival ${id}: ${useGame
          .getState()
          .content.events.map((e) => e.id)
          .join(', ')}`,
      );
    const today = Date.parse(`${localTime().slice(0, 10)}T12:00:00Z`);
    for (let days = 0; days <= 366; days++) {
      const day = new Date(today + days * DAY).toISOString().slice(0, 10);
      if (isEventActive(event, clockOfDay(day))) {
        await setTime(`${day}T15:00`);
        return day;
      }
    }
    throw new Error(`${id} does not take place in the next year`);
  },

  // ---------------------------------------------------------------- the phone

  /** true = no network. */
  offline: (on: boolean): void => airplane.switch(on),
  /** notes = reminders. answer: what somebody taps when the phone asks. 'unasked' = "no, but ask me again", as on Android after a first "no". */
  permit: (which: 'steps' | 'location' | 'camera' | 'notes', permission: Permission, answer?: Permission): void =>
    simulation.setPermission(which, permission, answer),
  /** Holds a QR code in front of the camera. Waits until a scanner is open; false = none was opened. */
  async scan(text: string, timeoutMs = 5_000): Promise<boolean> {
    for (const end = Date.now() + timeoutMs; Date.now() < end; await pause(50)) {
      if (pretendCodes.size === 0) continue;
      pretendCodes.emit(text);
      return true;
    }
    return false;
  },
  /**
   * The real room of the pretend phone. { support: 'full' } before a screen opens: this phone can show friends in the room. floor and table:
   * what it finds; light: 1000 = a normal room; sight: 'good' 'fast' 'bare' 'dark' 'none'.
   */
  room: (change: Partial<PretendRoom>): void => pretendRoom.setState(change),
  /** A link that opens the app, as the camera of the phone does it after it has read a code. Only in a browser. */
  link(url: string): void {
    const browser = Linking as unknown as { _dispatchEvent(event: 'url', data: { url: string }): void };
    browser._dispatchEvent('url', { url });
  },
  /** How full the battery is: 0.1 = ten percent. -1 = this phone does not say it. */
  battery: (level: number, charging = false): void => pretendBattery.setState({ now: batteryOf(level, charging) }),
  /** The pretend phone saves power by itself and asks every app to do the same. */
  lowPower: (on: boolean): void => pretendBattery.setState({ lowPower: on }),
  /** Opens a keyboard of this height, as a phone does when somebody types. 0 closes it. */
  keyboard: (points: number): void => pretendKeyboard(points),
  /** The text size of the pretend phone: 1 = as drawn, 2 = the largest letters of most phones. Until the page is loaded again. Only in a browser. */
  letters: (times: number): void => setLetters(times),
  /** What the phone answers when it asks for a grown-up: 'ask' shows the real question. */
  grownUp(answer: 'ask' | 'yes' | 'no'): void {
    grownUpAnswer.current = answer;
  },
  /** Asks for a grown-up like any screen does. */
  ask: (reason: string): Promise<boolean> => services.device.confirmGrownUp(reason),
  /** The open question with its two factors, for a test that answers it by hand. */
  question: () => grownUpGate.current(),
  /** Opens or closes the parent area without any question. */
  parent(open: boolean): void {
    useDevice.setState({ parentUntil: open ? clock.now() + DAY * 365 : 0 });
  },
  /** Answers payment questions by itself. null = ask with a sheet again. */
  pay: (decision: Decision | null): void => sandboxTill.always(decision),
  agreeLater: (): Promise<void> => sandboxTill.agreeLater(),
  /** Sounds, music, haptics, reminders, pictures, links and the light of the screen since the start. */
  diary: () => diary,
  /** Plays by ear, as on an iPhone with VoiceOver. The first call switches it on, the next ones tell what was heard since then. */
  ears,

  // ---------------------------------------------------------------- the game

  /** Starts as a guest who has seen the introduction. */
  guest(profile: Partial<PlayerState['profile']> = {}): void {
    useGame.getState().startGuest({ ageBand: 'adult', ...profile });
    controls.run({ type: 'flag', key: 'onboarded', value: 1 });
    simulation.stride(BALANCE.movement.strideM[useGame.getState().player.profile.ageBand]);
  },
  run: (command: Command, options?: { parent?: boolean }): Result => useGame.getState().run(command, options),
  /** Guests only: families get everything from the server. */
  give: (grants: Grant[]): Result => useGame.getState().run({ type: 'sys.grant', grants, reason: 'test' }),
  /** Somebody comes up to the player, as if it had been found by walking. Guests only. Say hello: 'purify.start' with this id. */
  call(speciesId: SpeciesId, details: Partial<PersonalSpawn> = {}): string {
    const { player } = useGame.getState();
    if (!player.guest) throw new Error('Only for guests: the server would not know this one');
    const now = clock.now();
    const id = `p-test-${speciesId}-${player.personal.length}`;
    const spawn: PersonalSpawn = {
      id,
      speciesId,
      kind: 'walkby',
      ring: 0,
      prismatic: false,
      size: 'normal',
      placeSeed: 7,
      bornAt: now,
      expiresAt: now + DAY,
      ...details,
    };
    useGame.setState({ player: { ...player, personal: [...player.personal, spawn] } });
    engine.world.beat();
    return id;
  },
  /** A little well comes up next to the player, as it does after a few hundred metres. Guests only. */
  well(): void {
    const { player } = useGame.getState();
    if (!player.guest) throw new Error('Only for guests: the server would not know this one');
    const now = clock.now();
    useGame.setState({
      player: { ...player, walkWell: { id: 'w-test', placeSeed: 3, bornAt: now, expiresAt: now + DAY } },
    });
    engine.world.beat();
  },
  /** Plays a whole encounter by the rules, as well as it can be played. Needs a walk that is running. */
  befriend(speciesId: SpeciesId, details: Partial<PersonalSpawn> = {}): Creature {
    const must = (command: Command): void => {
      const result = controls.run(command);
      if (!result.ok) throw new Error(`${command.type}: ${result.error} (${result.message})`);
    };
    const species = useGame.getState().content.speciesById.get(speciesId);
    if (!species) throw new Error(`Nobody is called "${speciesId}"`);
    must({ type: 'purify.start', from: { kind: 'personal', id: controls.call(speciesId, details) }, mode: 'steps' });
    must({ type: 'purify.feeling', guess: species.mood });
    for (let encounter = useGame.getState().player.encounter; encounter?.phase === 'soothe'; ) {
      const charm = encounter.charms.find((c) => effectOn(c, species) === 'soft') ?? encounter.charms[0]!;
      must({ type: 'purify.round', charm, score: 1 });
      encounter = useGame.getState().player.encounter;
    }
    must({ type: 'purify.seal', quality: 1 });
    const { creatures } = useGame.getState().player;
    return Object.values(creatures).reduce((a, b) =>
      Number.parseInt(a.uid.slice(1), 36) > Number.parseInt(b.uid.slice(1), 36) ? a : b,
    );
  },
  /** No quiet hours, no daily minutes, no caps. Guests only. */
  sandbox(on: boolean): void {
    testing.sandbox = on;
  },
  /** Everything a test may want to look at, as plain data. */
  state() {
    const { phase, player, sync } = useGame.getState();
    const { mode, pos, headingDeg, moving, outside, tooFast, calm, near, wells, sensors, map } = useWorld.getState();
    const { status, role, playerId, problem, family, approvals } = useSession.getState();
    const { settings, region, locale, parentUntil } = useDevice.getState();
    const metresTo = (to: { x: number; y: number }): number => Math.round(distance(pos, to));
    return {
      phase,
      sync,
      player,
      time: localTime(),
      online: !airplane.isOff(),
      device: { settings, region, locale, parentOpen: parentUntil > clock.now() },
      session: { status, role, playerId, problem, family, approvals },
      world: {
        mode,
        sensors,
        pos,
        headingDeg,
        moving,
        outside,
        tooFast,
        calm,
        map: map
          ? { radiusM: map.radiusM, places: map.places.length, roads: map.roads.length, attribution: map.attribution }
          : null,
        near: near.map((n) => ({
          key: n.key,
          pos: n.pos,
          ring: n.ring,
          from: n.from,
          speciesId: n.spawn.speciesId,
          hidden: n.hidden,
          metres: metresTo(n.pos),
        })),
        wells: wells.map((w) => ({
          key: w.key,
          pos: w.pos,
          at: w.at,
          restsUntil: w.restsUntil,
          metres: metresTo(w.pos),
        })),
      },
      screen: debugTargets.nav?.current ?? null,
      stageReady: director.ready(),
      /** A page lies on the whole 3D picture, or the app is away: nothing is drawn, and the clock of the phone is dark. */
      stageRests: director.store.getState().covered,
      /** The 3D picture is light at its upper edge: the clock of the phone gets dark letters. */
      lightEdge: upperEdge.isLight(),
    };
  },
  /** Opens screens directly: __game.nav.push('album'). */
  get nav(): Nav {
    if (!debugTargets.nav) throw new Error('The navigation is not there yet');
    return debugTargets.nav;
  },
  /** The way back of an Android phone, its button or a finger from the edge. false = nothing is open, and the phone puts the app away. */
  phoneBack: (): boolean => debugTargets.nav?.systemBack() ?? false,
  /** Every screen of this build, and which of them ask for a grown-up at this moment. */
  screens: (): Partial<Record<ScreenId, { grownUp: boolean }>> =>
    Object.fromEntries(
      Object.entries(debugTargets.screens ?? {}).map(([id, def]) => [id, { grownUp: def.grownUp === true }]),
    ),
  /**
   * Waits until the curtain is open. Without a 3D picture there is nothing to wait for. whole = until the last file is there and the camera
   * stands still: on a slow computer the curtain opens long before that. A number = and so many seconds of the stage longer, until everybody
   * has begun to do something. They pass slowly where every frame takes its time.
   */
  async stage(timeoutMs = 30_000, whole: boolean | number = false): Promise<boolean> {
    // what may come later is asked for when the curtain opens, a moment after it is ready
    const longer = typeof whole === 'number' ? whole : 0.3;
    /** When the last piece had arrived, on the clock of the stage. */
    let since: number | null = null;
    for (const end = Date.now() + timeoutMs; Date.now() < end; await pause(50)) {
      // the map grows by one slice in every picture: where one takes a minute (the simulator of an iPhone), it grows between them as well
      mapWork.step(10);
      const ready = director.ready();
      const { absent, covered, engine } = director.store.getState();
      if (ready && (whole === false || absent || covered)) return true;
      const { time } = loop.frame;
      // in the real room the camera is in somebody's hand, and ours sleeps wherever it was
      const still = engine === 'room' || rig.arrived();
      since = ready && director.awaited().length === 0 && still ? (since ?? time) : null;
      if (since !== null && time - since > longer) return true;
    }
    return false;
  },
  /** Shows a 3D scene without its screen, for people who build scenes. covers = edges that its screen will lie on. null = again what the screens want. */
  scene(scene: StageScene | null, covers: Partial<Margins> = {}): void {
    const before = rehearsal;
    rehearsal = scene && director.wish(scene, { ...NO_MARGINS, ...covers });
    before?.end();
  },
  cue: (cue: StageCue): void => director.cue(cue),
  /** Address of the picture that a screen would get of the stage now. null = none. */
  snapshot: (): Promise<string | null> => stageApi.snapshot(),
  /** Files that are still missing in the picture. */
  awaited: director.awaited,
  /**
   * How far the camera of the engine is from the place that the game has sent it to, as the engine itself says. `share` = of the way to what it
   * looks at. null = it says nothing, or nobody can see the stage.
   */
  camera(): (Astray & { share: number }) | null {
    const { absent, covered, engine: draws } = director.store.getState();
    const off = absent || covered || draws !== 'stage' ? null : astray();
    return off && { ...off, share: off.metres / (rig.shot.distance * cameraNow.scale) };
  },
  /** Degrees to which fingers have turned the picture. The camera itself follows softly. */
  yaw: (): number => rig.yaw,
  /** What stands on the stage, how far a change of scene has come, and where the camera is: a film can say itself whether something jumps. */
  view() {
    const { scene, phase } = director.store.getState();
    const { position, rotation, scale } = cameraNow;
    return { scene: scene.kind, phase, position, rotation, scale };
  },
  /** What can be touched on stage, and where on the screen. Friends walk about: ask again before every touch. */
  touchables,
  /** What the stage has told the screens about touches since the start. */
  touched: (): readonly StageTap[] => touched,
  /** How beautiful the 3D view is, instead of measuring it. Computers without a graphics card are much faster with 'low'. */
  quality: (level: QualityLevel): void => measured.setState({ level, fixed: true }),
  /** What floats in the air of all scenes. null = what belongs to the globe. */
  weather: (air: Air | null): void => useDebugWeather.setState({ air }),
  /** Writes the game to the phone and sends what is waiting. Needed before a test reloads the page: walks are saved every 15 s. */
  save: (): Promise<void> => engine.game.settle(),
  /** For everything that has no shortcut above: await __game.stores.session.getState().login({ email, password }) */
  stores: { game: useGame, device: useDevice, session: useSession, world: useWorld, party: useParty, payments },
  services,
};
export type GameControls = typeof controls;

declare global {
  var __game: GameControls | undefined;
}

export function installControls(): void {
  // real timers cannot follow a walk that takes a second instead of ten minutes
  let seconds = 0;
  simulation.onSecond(() => {
    engine.world.beat();
    if (++seconds % 30 === 0) engine.game.beat(true);
  });
  director.onTap((tap) => touched.push(tap));
  // a browser without a graphics card would count as a slow phone, in the middle of a test
  if (Platform.OS === 'web') measured.setState({ fixed: true });
  globalThis.__game = controls;
  // all scenes one after the other, for pictures from an emulator: `npm run look -- phone`
  if (process.env.EXPO_PUBLIC_PARADE)
    void (require('./parade.ts') as typeof import('./parade.ts')).parade(controls, process.env.EXPO_PUBLIC_PARADE);
}
