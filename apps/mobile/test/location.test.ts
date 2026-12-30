/** The position of the phone, as both systems report it: nothing that lies nearer to the last report than the distance that the app has asked for. */
import type { AtlasPack } from '@game/core';
import { M_PER_DEG } from '@game/core';
import { beforeEach, expect, it, vi } from 'vitest';
import { createStore } from 'zustand/vanilla';
import type { World } from '../src/state/world/store.ts';
import { createWorld } from '../src/state/world/store.ts';
import { Phone } from './support/phone.ts';

const system = vi.hoisted(() => ({ report: (_metres: number, _accuracy: number, _t: number): void => {} }));
vi.mock('expo-constants', () => ({ default: { expoConfig: { extra: {} } } }));
vi.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  getForegroundPermissionsAsync: async () => ({ granted: true, canAskAgain: true }),
  async watchPositionAsync({ distanceInterval }: { distanceInterval: number }, hear: (fix: object) => void) {
    let last = Number.POSITIVE_INFINITY;
    system.report = (metres, accuracy, timestamp) => {
      if (Math.abs(metres - last) < distanceInterval) return;
      last = metres;
      hear({
        coords: { latitude: HOME.lat + metres / M_PER_DEG, longitude: HOME.lng, accuracy, speed: 0 },
        timestamp,
      });
    };
    return { remove: () => undefined };
  },
}));
const { location } = await import('../src/services/phone/location.ts');

const HOME = { lat: 48.2, lng: 11.6 };
const GLOBE = { center: HOME, radiusM: 600, salt: 'c2FsdHNhbHRzYWx0c2FsdA' };
const STREETS: AtlasPack = {
  id: 'here',
  origin: HOME,
  roads: [-440, -280, -120, 0, 120, 280, 440].flatMap((at) => [
    { c: 'street' as const, p: [-600, at, 600, at] },
    { c: 'street' as const, p: [at, -600, at, 600] },
  ]),
  parks: [],
  water: [],
  buildings: [],
  spots: [],
  attribution: '© OpenStreetMap contributors',
  fetchedAt: 0,
};

let phone: Phone;
let world: World;
/** Sits still for so many seconds, and the position trembles by a metre. Counts the seconds in which the globe says that it cannot see the sky. */
async function rest(seconds: number, accuracy = 4): Promise<number> {
  let weak = 0;
  for (let second = 0; second < seconds; second++) {
    await phone.time.pass(1_000);
    if (second % 2 === 0) system.report(Math.sin(second), accuracy, phone.time.now);
    if (world.store.getState().sensors === 'weak') weak++;
  }
  return weak;
}

beforeEach(async () => {
  phone = new Phone();
  phone.confirmed = true;
  await phone.game.open('en');
  phone.store.startGuest({ ageBand: 'adult' });
  phone.run({ type: 'safety.update', patch: { modes: { steps: true, gps: true, stroll: true } } }, { parent: true });
  phone.run({ type: 'outing.start', together: true });
  world = createWorld({
    services: {
      clock: { now: () => phone.time.now, tz: () => 0 },
      steps: { status: async () => 'denied', request: async () => 'denied', watch: () => () => undefined },
      location,
      compass: { watch: () => () => undefined },
    },
    game: phone.game.store,
    device: createStore(() => ({ globe: GLOBE, region: 'ready', settings: { batterySaver: false } })) as never,
    timers: phone.time,
  });
  world.setMap(GLOBE, [STREETS]);
  await world.store.getState().start('gps');
});

it('whoever sits on a bench is not told that the sky cannot be seen', async () => {
  expect(await rest(300)).toBe(0);
  expect(world.store.getState()).toMatchObject({ sensors: 'ok', moving: false, calm: true });
});

it('whoever goes into a shop is told so after a moment, and not any more when they come out', async () => {
  expect(await rest(60)).toBe(0);
  // the phone still knows the street, but nobody could walk with that
  expect(await rest(60, 400)).toBeGreaterThan(30);
  await rest(5);
  expect(await rest(60)).toBe(0);
});
