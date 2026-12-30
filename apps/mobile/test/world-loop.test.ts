import type { AgeBand, AtlasPack, LatLng } from '@game/core';
import { BALANCE, HOUR, M_PER_DEG, MINUTE } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { GpsFix, Permission } from '../src/contracts/services.ts';
import type { DeviceStore } from '../src/contracts/state.ts';
import { createListeners } from '../src/services/shared/listeners.ts';
import { DEFAULT_SETTINGS } from '../src/state/device.ts';
import type { World } from '../src/state/world/store.ts';
import { createWorld } from '../src/state/world/store.ts';
import { Phone } from './support/phone.ts';
import { settled } from './support/time.ts';

const HOME: LatLng = { lat: 48.2, lng: 11.6 };
const GLOBE: PlacedGlobe = { center: HOME, radiusM: 600, salt: 'c2FsdHNhbHRzYWx0c2FsdA' };
/** Streets every eighty metres around the middle of the globe, or a region that has none. */
const region = (lines: number[]): AtlasPack => ({
  id: 'here',
  origin: HOME,
  roads: lines.flatMap((at) => [
    { c: 'street' as const, p: [-600, at, 600, at] },
    { c: 'street' as const, p: [at, -600, at, 600] },
  ]),
  parks: [],
  water: [],
  buildings: [],
  spots: [],
  attribution: '© OpenStreetMap contributors',
  fetchedAt: 0,
});
const STREETS = [region([-440, -360, -280, -200, -120, -40, 40, 120, 200, 280, 360, 440])];
const DESERT = [region([])];
const STRIDE = BALANCE.movement.strideM;

/** Sensors that report exactly what a test says. */
class Sensors {
  readonly steps = createListeners<[{ steps: number; t: number }]>();
  readonly fixes = createListeners<[GpsFix]>();
  readonly compass = createListeners<[number]>();
  readonly allowed: Record<'steps' | 'location', Permission> = { steps: 'granted', location: 'granted' };
  /** What somebody taps when the phone asks. */
  answer: Permission = 'granted';
  asked: string[] = [];
}

describe('the walk through the globe', () => {
  let phone: Phone;
  let sensors: Sensors;
  let world: World;
  /** One more, on the same phone, that has no map yet. */
  let make: () => typeof world;
  let device: StoreApi<Pick<DeviceStore, 'globe' | 'region' | 'settings'>>;
  let walks: Array<{ meters: number; ms: number; mode: string; ring: number; at: number }>;

  const start = async (ageBand: AgeBand = 'adult'): Promise<void> => {
    phone = new Phone();
    phone.confirmed = true;
    await phone.game.open('en');
    phone.store.startGuest({ ageBand });
    // satellites are off until a grown-up allows them
    phone.run({ type: 'safety.update', patch: { modes: { steps: true, gps: true, stroll: true } } }, { parent: true });
    phone.run({ type: 'outing.start', together: true });
    sensors = new Sensors();
    walks = [];
    const { run } = phone.store;
    phone.game.store.setState({
      run(cmd, options) {
        const result = run(cmd, options);
        if (cmd.type === 'walk' && result.ok)
          walks.push({ meters: cmd.meters, ms: cmd.ms, mode: cmd.mode, ring: cmd.ring, at: phone.time.now });
        return result;
      },
    });
    device = createStore<Pick<DeviceStore, 'globe' | 'region' | 'settings'>>(() => ({
      globe: null,
      region: 'none',
      settings: DEFAULT_SETTINGS,
    }));
    const sensor = (which: 'steps' | 'location') => ({
      status: async () => sensors.allowed[which],
      async request() {
        sensors.asked.push(which);
        sensors.allowed[which] = sensors.answer;
        return sensors.answer;
      },
    });
    make = () =>
      createWorld({
        services: {
          clock: { now: () => phone.time.now, tz: () => 0 },
          steps: { ...sensor('steps'), watch: (on) => sensors.steps.add(on) },
          location: {
            ...sensor('location'),
            supported: true,
            watch: (on) => sensors.fixes.add(on),
            once: async () => HOME,
          },
          compass: { watch: (on) => sensors.compass.add(on) },
        },
        game: phone.game.store,
        device: device as never,
        timers: phone.time,
      });
    world = make();
    world.setMap(null, []);
  };
  const now = () => world.store.getState();
  /** One second at a time, two steps in each. */
  const stroll = async (seconds: number, stepsPerSecond = 2): Promise<void> => {
    for (let i = 0; i < seconds; i++) {
      await phone.time.pass(1_000);
      sensors.steps.emit({ steps: stepsPerSecond, t: phone.time.now });
    }
    await phone.time.pass(1_000);
  };
  const metres = (): number => walks.reduce((sum, w) => sum + w.meters, 0);

  beforeEach(() => start());

  describe('with steps and compass', () => {
    it('turns steps into metres, in commands that are at least five seconds apart', async () => {
      await now().start('steps');
      sensors.compass.emit(0);
      await stroll(60);
      now().stop();
      const expected = 120 * STRIDE.adult;
      expect(metres()).toBeGreaterThan(expected * 0.95);
      expect(metres()).toBeLessThan(expected * 1.05);
      expect(phone.player.stats.stepMeters).toBeCloseTo(metres(), 5);
      expect(walks.length).toBeLessThanOrEqual(13);
      const gaps = walks.slice(1, -1).map((w, i) => w.at - walks[i]!.at);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(5_000);
      // the time of all walks is the time that has passed, or walking would look like running
      expect(walks.reduce((sum, w) => sum + w.ms, 0)).toBeGreaterThan(55_000);
      expect(now().pos.y).toBeGreaterThan(50);
      expect(now().headingDeg).toBe(0);
    });

    it('shows a child further than its short legs would seem', async () => {
      await start('little');
      await now().start('steps');
      await stroll(60);
      now().stop();
      expect(metres()).toBeLessThan(120 * STRIDE.little * 1.05);
      expect(metres()).toBeGreaterThan(120 * STRIDE.little * 0.95);
    });

    it('moves the figure but counts nothing before the outing has begun', async () => {
      phone.run({ type: 'outing.end' });
      await now().start('steps');
      await stroll(20);
      expect(now().pos).not.toEqual({ x: 0, y: 0 });
      now().stop();
      expect(walks).toEqual([]);
    });

    it('knows whether somebody walks or stands', async () => {
      await now().start('steps');
      expect(now().moving).toBe(false);
      await stroll(5);
      expect(now().moving).toBe(true);
      const { pos } = now();
      await phone.time.pass(6_000);
      expect(now().moving).toBe(false);
      expect(now().pos).toEqual(pos);
    });

    it('counts a walk with the phone in the pocket when it comes out again', async () => {
      await now().start('steps');
      await stroll(10);
      const before = metres();
      world.pause();
      // ten minutes without a sign of life; then the step counter reports everything at once
      phone.time.now += 10 * MINUTE;
      world.resume();
      await phone.time.pass(3_000);
      sensors.steps.emit({ steps: 900, t: phone.time.now });
      await phone.time.pass(10_000);
      const pocket = metres() - before;
      expect(pocket).toBeGreaterThan(900 * STRIDE.adult * 0.9);
      expect(pocket).toBeLessThan(900 * STRIDE.adult * 1.1);
      expect(now().tooFast).toBe(false);
    });

    it.each([60, 95, 120, 200, 260])('counts every metre of %i minutes in the pocket', async (minutes) => {
      await now().start('steps');
      await stroll(10);
      const [before, sent] = [metres(), walks.length];
      world.pause();
      phone.time.now += minutes * MINUTE;
      phone.game.beat(false);
      world.resume();
      await phone.time.pass(3_000);
      sensors.steps.emit({ steps: minutes * 100, t: phone.time.now });
      await phone.time.pass(10_000);
      expect(metres() - before).toBeCloseTo(minutes * 100 * STRIDE.adult, -1);
      // the server refuses the whole walk when it claims more time than this
      const claimed = walks.slice(sent).reduce((sum, w) => sum + w.ms, 0);
      expect(claimed).toBeLessThanOrEqual(BALANCE.trust.pocketMs + BALANCE.trust.toleranceMs);
    });

    it('ends an outing that was really forgotten, as soon as the step counter could have answered', async () => {
      await now().start('steps');
      await stroll(150);
      world.pause();
      phone.time.now += 5 * HOUR;
      phone.game.beat(false);
      world.resume();
      expect(phone.player.outing).not.toBeNull();
      await phone.time.pass(30_000);
      phone.game.beat(true);
      expect(phone.player.outing).toBeNull();
      expect(phone.player.trail.outings).toBe(1);
    });

    it('is silent in the background', async () => {
      await now().start('steps');
      await stroll(3);
      world.pause();
      const count = walks.length;
      const { waiting } = phone.time;
      await phone.time.pass(5 * MINUTE);
      expect(walks).toHaveLength(count);
      expect(phone.time.waiting).toBeLessThanOrEqual(waiting);
    });
  });

  describe('with satellites', () => {
    /** Walks east with 1.4 m/s, or whatever is wanted. */
    const drive = async (seconds: number, speed: number, from = 0): Promise<number> => {
      let east = from;
      for (let i = 0; i < seconds; i++) {
        await phone.time.pass(1_000);
        east += speed;
        sensors.fixes.emit({
          lat: HOME.lat,
          lng: HOME.lng + east / (M_PER_DEG * Math.cos((HOME.lat * Math.PI) / 180)),
          accuracyM: 6,
          speed,
          t: phone.time.now,
        });
      }
      return east;
    };
    beforeEach(async () => {
      device.setState({ globe: GLOBE, region: 'ready' });
      world.setMap(GLOBE, STREETS);
      await now().start('gps');
    });

    it('follows the family and counts what it walks', async () => {
      await drive(120, 1.4);
      now().stop();
      expect(metres()).toBeGreaterThan(168 * 0.8);
      expect(metres()).toBeLessThan(168 * 1.15);
      expect(phone.player.stats.gpsMeters).toBeCloseTo(metres(), 5);
      expect(now().pos.x).toBeGreaterThan(120);
      expect(walks.every((w) => w.mode === 'gps')).toBe(true);
    });

    it('waits for the real streets', async () => {
      now().stop();
      for (const region of ['none', 'loading', 'missing'] as const) {
        device.setState({ region });
        await now().start('gps');
        expect(now().sensors, region).toBe('noMap');
        expect(sensors.fixes.size).toBe(0);
      }
      device.setState({ region: 'ready' });
      await now().start('gps');
      expect(now().sensors).toBe('ok');
    });

    it('never sends real feet over an invented meadow, and steps work there', async () => {
      now().stop();
      world.setMap(GLOBE, DESERT);
      expect(now().map!.attribution).toBe('');
      expect(device.getState().region).toBe('ready');
      await now().start('gps');
      expect(now().sensors).toBe('noMap');
      expect([sensors.fixes.size, sensors.asked.length]).toEqual([0, 0]);
      await now().start('steps');
      expect(now().sensors).toBe('ok');
      await stroll(20);
      now().stop();
      expect(metres()).toBeGreaterThan(20);
    });

    it('stops when the globe is placed somewhere else, until the streets of that place are there', async () => {
      const elsewhere = { ...GLOBE, salt: 'b3RoZXJzYWx0b3RoZXJzYQ' };
      world.setMap(elsewhere, []);
      expect(now().sensors).toBe('noMap');
      expect(sensors.fixes.size).toBe(0);
      world.setMap(elsewhere, STREETS);
      await now().start('gps');
      expect(now().sensors).toBe('ok');
      // the same globe that is drawn again does not end a walk
      world.setMap(elsewhere, []);
      expect(now().sensors).toBe('ok');
      expect(sensors.fixes.size).toBe(1);
      // but too few places are left on its streets: now there is a meadow, and real feet do not follow its paths
      world.setMap(elsewhere, DESERT);
      expect(now().sensors).toBe('noMap');
      expect(sensors.fixes.size).toBe(0);
    });

    it('nobody can be met while walking, and a moment later they can', async () => {
      const edge = await drive(12, 1.2);
      expect(now().calm).toBe(false);
      for (let i = 0; i < 6; i++) await drive(1, 0, edge);
      expect(now().calm).toBe(true);
    });

    it('does not count a ride in the car', async () => {
      await drive(60, 14);
      expect(now().tooFast || now().outside).toBe(true);
      expect(metres()).toBeLessThan(60);
    });

    it('says when the family has left the globe; the way still counts', async () => {
      const edge = await drive(400, 1.5);
      expect(now().outside).toBe(false);
      const inside = metres();
      await drive(120, 1.5, edge);
      expect(now().outside).toBe(true);
      // and everybody who can be met stays inside
      expect(now().near.every((n) => Math.hypot(n.pos.x, n.pos.y) <= 600)).toBe(true);
      now().stop();
      expect(metres() - inside).toBeGreaterThan(100);
    });

    it('says when the signal is weak, and when it is back', async () => {
      await drive(5, 1.4);
      expect(now().sensors).toBe('ok');
      await phone.time.pass(30_000);
      expect(now().sensors).toBe('weak');
      await drive(3, 1.4, 10);
      expect(now().sensors).toBe('ok');
    });

    it('adds the steps of a phone that slept in the pocket', async () => {
      await drive(5, 1.4);
      const before = metres();
      world.pause();
      phone.time.now += 5 * MINUTE;
      world.resume();
      await phone.time.pass(1_000);
      sensors.steps.emit({ steps: 400, t: phone.time.now });
      await phone.time.pass(15_000);
      now().stop();
      expect(metres() - before).toBeCloseTo(400 * STRIDE.adult, -1);
    });

    it('never puts a position into a command or into what is saved', async () => {
      await drive(60, 1.4);
      await phone.game.settle();
      const saved = [...phone.local.items.values()].join('\n');
      expect(saved).not.toMatch(/48\.2|11\.6\d|"lat"|"lng"|salt/);
    });
  });

  describe('from the sofa', () => {
    it('walks to where somebody taps', async () => {
      await now().start('stroll');
      now().strollTo({ x: 40, y: 30 });
      expect(now().route.length).toBeGreaterThanOrEqual(4);
      await phone.time.pass(60_000);
      expect(Math.hypot(now().pos.x - 40, now().pos.y - 30)).toBeLessThan(25);
      expect(now().route).toEqual([]);
      expect(now().moving).toBe(false);
      now().stop();
      expect(phone.player.stats.strollMeters).toBeGreaterThan(20);
    });
  });

  describe('permissions', () => {
    it('asks once and starts when somebody agrees', async () => {
      sensors.allowed.steps = 'unasked';
      await now().start('steps');
      expect(sensors.asked).toEqual(['steps']);
      expect(now().sensors).toBe('ok');
    });
    it('accepts a no', async () => {
      device.setState({ region: 'ready' });
      world.setMap(GLOBE, STREETS);
      sensors.allowed.location = 'unasked';
      sensors.answer = 'denied';
      await now().start('gps');
      expect(now().sensors).toBe('denied');
      expect(sensors.fixes.size).toBe(0);
    });
    it('asks a phone that says "no, but ask me again" at the beginning and after a touch, never by itself', async () => {
      sensors.allowed.steps = 'unasked';
      sensors.answer = 'unasked';
      await now().start('steps');
      expect(sensors.asked).toEqual(['steps']);
      expect(now()).toMatchObject({ sensors: 'denied', askable: true });
      // the app comes back to the front, for example from the question itself
      for (let i = 0; i < 3; i++) await now().start('steps', { ask: false });
      expect(sensors.asked).toEqual(['steps']);
      expect(now()).toMatchObject({ sensors: 'denied', askable: true });
      // a finger asks, and the second "no" is for good
      sensors.answer = 'denied';
      await now().start('steps');
      expect(sensors.asked).toEqual(['steps', 'steps']);
      expect(now()).toMatchObject({ sensors: 'denied', askable: false });
      await now().start('steps');
      expect(sensors.asked).toHaveLength(2);
      // yes in the settings of the phone needs no question
      sensors.allowed.steps = 'granted';
      await now().start('steps', { ask: false });
      expect(now()).toMatchObject({ sensors: 'ok', askable: false });
    });
    it('does not even ask when the grown-ups have switched a way to walk off', async () => {
      const { safety } = phone.player;
      phone.game.store.setState({
        player: { ...phone.player, safety: { ...safety, modes: { ...safety.modes, gps: false } } },
      });
      sensors.allowed.location = 'unasked';
      await now().start('gps');
      expect(sensors.asked).toEqual([]);
      expect(now().sensors).toBe('denied');
    });
    it('leaves no sensor running', async () => {
      device.setState({ region: 'ready' });
      world.setMap(GLOBE, STREETS);
      await now().start('gps');
      expect(sensors.fixes.size).toBe(1);
      await now().start('steps');
      now().stop();
      expect([sensors.steps.size, sensors.fixes.size, sensors.compass.size]).toEqual([0, 0, 0]);
      await phone.time.pass(1);
      expect(now().sensors).toBe('idle');
    });
  });

  describe('who is around', () => {
    it('finds neighbours at once and forgets those who have become friends', async () => {
      const [first] = now().near;
      expect(first).toBeDefined();
      const { from } = first!;
      if (from.kind !== 'wild') throw new Error('The first ones are wild');
      expect(phone.run({ type: 'purify.start', from, mode: 'steps' }).ok).toBe(true);
      phone.run({ type: 'purify.leave' });
      const claims = Object.keys(phone.player.claims).length;
      expect(now().near.some((n) => n.key === first!.key)).toBe(claims === 0);
    });

    it('meets others elsewhere', async () => {
      const before = now().near.map((n) => n.key);
      await now().start('steps');
      sensors.compass.emit(90);
      await stroll(240);
      expect(now().near.map((n) => n.key)).not.toEqual(before);
      expect(now().near.length).toBeGreaterThan(0);
    });

    it('looks less often when the battery is low', async () => {
      const looks = async (batterySaver: boolean): Promise<number> => {
        device.setState({ settings: { ...DEFAULT_SETTINGS, batterySaver } });
        await now().start('steps');
        let changes = 0;
        const stop = world.store.subscribe((next, previous) => {
          if (next.near !== previous.near) changes++;
        });
        // every look sees another half hour, so every look finds other neighbours
        for (let i = 0; i < 12; i++) {
          await phone.time.pass(1_000);
          phone.time.now += 30 * MINUTE;
        }
        stop();
        now().stop();
        return changes;
      };
      expect(await looks(false)).toBeGreaterThanOrEqual(await looks(true));
    });
  });

  describe('another globe', () => {
    it('begins in its middle, and streets that arrive later change nothing', async () => {
      await now().start('steps');
      await stroll(20);
      const { pos } = now();
      world.setMap(null, []);
      expect(now().pos).toEqual(pos);
      world.setMap(GLOBE, []);
      expect(now().pos).toEqual({ x: 0, y: 0 });
      expect(now().map!.radiusM).toBe(600);
      // the walk goes on without another tap
      await stroll(10);
      expect(now().pos).not.toEqual({ x: 0, y: 0 });
    });

    it('is drawn in small pieces, and the old one stays until it is finished', async () => {
      await now().start('steps');
      const before = now().map;
      let done = false;
      const drawing = world.drawMap({ ...GLOBE, radiusM: 2_000 }, STREETS).then((shown) => {
        done = shown;
      });
      await settled();
      expect(done).toBe(false);
      expect(now().map).toBe(before);
      // the family walks on meanwhile
      await stroll(3);
      await phone.time.pass(60_000);
      await drawing;
      expect(done).toBe(true);
      expect(now().map!.radiusM).toBe(Math.min(2_000, phone.player.safety.radiusM));
      expect(now().map!.attribution).not.toBe('');
      expect(now().sensors).toBe('ok');
    });

    it('lets everybody who begins to walk meanwhile wait until the walk has really begun', async () => {
      const fresh = make();
      void fresh.drawMap(null, []);
      const states: string[] = [];
      const begun = [1, 2].map(async () => {
        await fresh.store.getState().start('steps');
        states.push(fresh.store.getState().sensors);
      });
      await phone.time.pass(60_000);
      await Promise.all(begun);
      expect(states).toEqual(['ok', 'ok']);
      const stopped = fresh.store.getState().start('steps');
      fresh.store.getState().stop();
      await stopped;
      expect(fresh.store.getState().sensors).toBe('idle');
    });

    it('is only the newest one when two are ordered, and none that nobody wants any more', async () => {
      // a phone on which every slice is over after one step: a quick computer would draw the first map before the second one is ordered
      let ms = 0;
      const slow = vi.spyOn(performance, 'now').mockImplementation(() => (ms += 10));
      onTestFinished(() => slow.mockRestore());
      const first = world.drawMap(GLOBE, STREETS);
      const second = world.drawMap(null, []);
      await phone.time.pass(60_000);
      expect(await Promise.all([first, second])).toEqual([false, true]);
      const map = now().map;
      const third = world.drawMap(GLOBE, STREETS, () => false);
      await phone.time.pass(60_000);
      expect(await third).toBe(false);
      expect(now().map).toBe(map);
    });

    it('is never larger than the grown-ups allow for this player', () => {
      const { safety } = phone.player;
      phone.game.store.setState({ player: { ...phone.player, safety: { ...safety, radiusM: 300 } } });
      world.setMap(GLOBE, []);
      expect(now().map!.radiusM).toBe(300);
    });
  });
});
