/** Plays the scenes one after the other and measures them. The page beside it only shows what comes out. */
import type { LatLng } from '@game/core';
import { globeMapSteps } from '@game/globe';
import { makeTown, packsOf } from '@game/globe/pretend-town';
import type { KeeperLook, StageCreature, StageScene } from '../../../contracts/stage.ts';
import { director } from '../../../stage/director.ts';
import { loop } from '../../../stage/loop.ts';
import type { SceneSpeed, TownSpeed } from '../../../stage/speed.ts';
import { lineOfScene, lineOfTown, linesOfPhone, summary } from '../../../stage/speed.ts';
import { measured } from '../../../stage/use-quality.ts';

/** A phone for which this is too short has given its answer. */
const WAITS_MS = 60_000;
const TICK_MS = 10;
/** An ordinary walk of a family, in metres per second. */
const WALKS = 1.3;
const RADII = [500, 1000, 2000];
/** Nobody lives there: the town around it is made up. */
const NOWHERE: LatLng = { lat: 40.4168, lng: -3.7038 };
const SALT = 'AAECAwQFBgcICQoLDA0ODw';
const REALM = 'cozy-hollow';

export interface SpeedRun {
  /** For each scene. */
  seconds: number;
  keeper: KeeperLook;
  /** Whose uid is in the garden is not asked: the garden is that of the player. */
  show(scene: StageScene): void;
  say(line: string): void;
  isOver(): boolean;
}

const pause = (ms: number): Promise<void> => new Promise((goOn) => setTimeout(goOn, ms));
const guest = (speciesId: string): StageCreature => ({ key: speciesId, speciesId });
const EIGHT = ['snoozle', 'plumpo', 'fortling', 'soxolo', 'mallowink', 'cushtellan', 'flaplet', 'escargogo'].map(guest);

const scenesFor = (keeper: KeeperLook): Array<[string, StageScene]> => [
  ['Encounter', { kind: 'encounter', creature: EIGHT[0]!, mist: 0.6, realm: REALM }],
  ['Garden', { kind: 'garden' }],
  ['Cheer-Off', { kind: 'match', realm: REALM, own: EIGHT.slice(1, 4), ownActive: 0, foe: EIGHT[6]!, resting: [] }],
  ['Eight friends at the fire', { kind: 'campfire', friends: EIGHT, keeper }],
  ['Globe, walking', { kind: 'globe', view: 'follow' }],
];

/** Waits, and says how long a finger would have waited in the worst moment. */
async function until(isThere: () => boolean, isOver: () => boolean): Promise<{ took: number | null; stuck: number }> {
  const began = performance.now();
  let last = began;
  let stuck = 0;
  for (;;) {
    await pause(TICK_MS);
    const now = performance.now();
    stuck = Math.max(stuck, now - last - TICK_MS);
    last = now;
    if (isThere()) return { took: now - began, stuck };
    if (now - began > WAITS_MS || isOver()) return { took: null, stuck };
  }
}

async function measureScene(name: string, scene: StageScene, run: SpeedRun): Promise<SceneSpeed> {
  const before = director.store.getState().visit;
  run.show(scene);
  const opening = await until(() => {
    const now = director.store.getState();
    return now.absent || (now.phase === 'open' && now.scene.kind === scene.kind && now.visit !== before);
  }, run.isOver);
  const rest = await until(director.complete, run.isOver);
  const opens = opening.took ?? WAITS_MS;
  const frames: number[] = [];
  const stop = loop.watch((dt) => frames.push(dt * 1000));
  for (let s = 0; s < run.seconds && !run.isOver(); s++) await pause(1_000);
  stop();
  return {
    name,
    opens,
    whole: rest.took === null ? null : opens + rest.took,
    stuck: Math.max(opening.stuck, rest.stuck),
    speed: summary(frames),
  };
}

/** The same steps as in the world store, but here every one of them is measured. */
export async function measureTown(radiusM: number): Promise<TownSpeed> {
  const packs = packsOf(makeTown(radiusM, { dense: true }), NOWHERE, radiusM);
  await pause(0);
  const steps = globeMapSteps({ center: NOWHERE, radiusM, salt: SALT }, packs);
  let work = 0;
  let longest = 0;
  for (let sincePause = 0; ; ) {
    const start = performance.now();
    const { done } = steps.next();
    const took = performance.now() - start;
    work += took;
    longest = Math.max(longest, took);
    sincePause += took;
    if (done) return { radiusM, work, longest };
    if (sincePause < 8) continue;
    await pause(0);
    sincePause = 0;
  }
}

const level = (): string => {
  const { level, fixed } = measured.getState();
  return fixed ? `${level} (set by hand)` : level;
};

export async function runSpeed(run: SpeedRun): Promise<void> {
  const controls = globalThis.__game;
  if (!controls) return run.say('This build has no pretend sensors: build it with EXPO_PUBLIC_HARNESS=1');
  run.say(`Level before: ${level()}`);
  for (const line of linesOfPhone(performance as unknown as Parameters<typeof linesOfPhone>[0])) run.say(line);
  for (const [name, scene] of scenesFor(run.keeper)) {
    if (run.isOver()) return;
    if (scene.kind === 'globe') {
      // before the handshake the globe is a small one that sleeps
      if (!controls.state().player.outing) controls.run({ type: 'outing.start', together: true });
      await controls.move('steps');
      controls.walk(10_000, 20, { live: true, speed: WALKS }).catch(() => undefined);
    }
    run.say(lineOfScene(await measureScene(name, scene, run)));
  }
  controls.stop();
  for (const radiusM of RADII) {
    if (run.isOver()) return;
    run.say(lineOfTown(await measureTown(radiusM)));
  }
  run.say(`Level afterwards: ${level()}`);
}
