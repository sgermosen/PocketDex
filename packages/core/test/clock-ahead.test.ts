/**
 * The clock of a phone was ahead, and its walk has been moved back. `shownAt` says what the clock showed. It decides who stood there and
 * nothing else: a modified app that writes there whatever it likes meets nobody whom it could not have met honestly, and gets nothing twice.
 */
import { describe, expect, it } from 'vitest';
import type { Ctx } from '../src/index.ts';
import {
  BALANCE,
  claimsIn,
  DAY,
  dayKey,
  execute,
  HOUR,
  hash32,
  MINUTE,
  Rng,
  rideGuests,
  spawnWindow,
  wildAt,
  windowEnd,
  withClockPutBack,
} from '../src/index.ts';
import { Play, WEDNESDAY } from './support/play.ts';
import { later, likelyCommand } from './support/random-play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

class Phone extends Play {
  /** So much its clock was ahead. */
  ahead = 0;
  override get ctx(): Ctx {
    return { ...super.ctx, ...(this.ahead ? { shownAt: this.now + this.ahead } : {}) };
  }
  /** The server gives an account the days around this one. */
  static withAccount(now: number = WEDNESDAY): Phone {
    const p = new Phone({ now, guest: false, profile: { ageBand: 'adult' } });
    const days = Array.from({ length: BALANCE.limits.seedDays }, (_, n) => dayKey({ now: now + (n - 1) * DAY, tz: 0 }));
    p.run({ type: 'sys.seeds', seeds: Object.fromEntries(days.map((day) => [day, hash32('family', day)])) });
    p.outside();
    p.set((s) => void (s.light.current = 1_000));
    return p;
  }
  /** Somebody turns the clock. A walk that seems to be hours old ends, and they set out again. */
  turn(ahead: number): this {
    this.ahead = ahead;
    this.tick();
    if (!this.state.outing) this.run({ type: 'outing.start', together: false });
    return this;
  }
  get seen(): number {
    return this.now + this.ahead;
  }
  /** Everybody who waits on the map in the half hour that the clock shows. */
  onTheMap(at = this.seen) {
    const window = spawnWindow(at);
    return Array.from({ length: 60 }, (_, slot) => slot)
      .filter((slot) => wildAt(this.content, this.state, 0, slot, window, 0))
      .map((slot) => ({ kind: 'wild', slot, window, ring: 0 }) as const);
  }
}

describe('whoever was met while the clock was ahead', () => {
  it.each([30 * MINUTE, 3 * HOUR, DAY, 9 * DAY])('stood on the map in that half hour (%i ms)', (ahead) => {
    const p = Phone.withAccount();
    const [first, second] = p.onTheMap(p.now + ahead);
    const start = { type: 'purify.start', from: first!, mode: 'steps' } as const;
    // without the clock nobody believes it
    expect(p.refused(start)).toBe('notFound');
    p.turn(ahead).run(start);
    expect(p.state.encounter!.speciesId).toBe(wildAt(toy, p.state, 0, first!.slot, first!.window, 0)!.speciesId);
    p.soothe();
    // it is still that half hour, and then the true one comes
    expect(p.refused(start)).toBe('alreadyClaimed');
    p.now = windowEnd(first!.window) - MINUTE;
    p.turn(0);
    expect(p.refused(start)).toBe('alreadyClaimed');
    // the others of that half hour are still there
    expect(p.refused({ ...start, from: second! })).toBe('accepted');
  });

  it('is not believed for a day whose seed the family never had', () => {
    const p = Phone.withAccount();
    p.turn(12 * DAY);
    for (let slot = 0; slot < 50; slot++) {
      const from = { kind: 'wild', slot, window: spawnWindow(p.seen), ring: 0 } as const;
      expect(p.refused({ type: 'purify.start', from, mode: 'steps' })).toBe('notFound');
    }
  });

  it('comes along with the name and the looks of that day, and never a second time', () => {
    const walked = (p: Phone, meters: number) => {
      const before = new Set(p.state.personal.map((x) => x.id));
      p.walk(meters);
      return p.state.personal.filter((x) => !before.has(x.id)).map((x) => `${x.id} ${x.speciesId} ${x.size}`);
    };
    // the phone itself, which believes that it is tomorrow
    const tomorrow = Phone.withAccount();
    tomorrow.now += DAY;
    tomorrow.turn(0);
    // the server, which knows better
    const server = Phone.withAccount();
    server.turn(DAY);
    const met = Array.from({ length: 8 }, () => walked(server, 160));
    expect(met).toEqual(Array.from({ length: 8 }, () => walked(tomorrow, 160)));
    expect(met.flat().length).toBeGreaterThan(5);

    // tomorrow is really there
    server.now += DAY;
    server.turn(0);
    const names = [...met, ...Array.from({ length: 8 }, () => walked(server, 160))].flat().map((x) => x.split(' ')[0]);
    expect(new Set(names).size).toBe(names.length);
  });

  it('comes with a Cloud Ride from the list that hung there', () => {
    const p = Phone.withAccount();
    const ride = toy.items.find((x) => x.effect.type === 'ride')!;
    p.has(ride.id);
    p.turn(2 * DAY);
    const day = dayKey({ now: p.seen, tz: 0 });
    const ring = ride.effect.type === 'ride' ? ride.effect.ring : 0;
    const guests = rideGuests(toy, { ...p.state, day: { ...p.state.day, dayKey: day } }, { now: p.seen, tz: 0 }, ring);
    p.run({ type: 'item.use', item: ride.id, guest: guests.at(-1)! });
    expect(p.state.personal.map((x) => x.speciesId)).toContain(guests.at(-1));
    // a day has as many rides as before
    p.has(ride.id, 9);
    p.ahead = 0;
    for (let n = 1; n < BALANCE.limits.shortcutsPerDay; n++) p.run({ type: 'item.use', item: ride.id });
    p.turn(3 * DAY);
    expect(p.refused({ type: 'item.use', item: ride.id })).toBe('dailyCap');
  });
});

describe('a clock that was ahead opens nothing', () => {
  /** Five days before the festival of winter. */
  const ADVENT = Date.parse('2026-12-15T14:00:00Z');

  it('no day, no week, no present, no festival', () => {
    const p = Phone.withAccount(ADVENT);
    p.log.length = 0;
    const before = p.state;
    p.turn(6 * DAY);
    expect(p.events('day.new')).toEqual([]);
    expect(p.state.day.dayKey).toBe('2026-12-15');
    expect(p.state.quests).toEqual(before.quests);
    expect(p.state.bag).toEqual(before.bag);
    // the stall of that festival is still closed, and opens when it is really there
    p.set((s) => void (s.wallet.buttons = 100));
    expect(p.refused({ type: 'shop.buy', offer: 'snow-globe' })).not.toBe('accepted');
    p.now += 6 * DAY;
    p.ahead = 0;
    expect(p.refused({ type: 'shop.buy', offer: 'snow-globe' })).toBe('accepted');
  });

  it('no quiet hour, and no new minutes of play', () => {
    const p = Phone.withAccount();
    p.run({ type: 'outing.end' });
    p.asParent({ type: 'safety.update', patch: { quietFrom: 20 * 60, quietTo: 7 * 60, dailyMinutes: 60 } });
    p.now = Date.parse('2026-10-14T21:00:00Z');
    p.ahead = 13 * HOUR;
    expect(p.refused({ type: 'outing.start', together: true })).toBe('quietHours');
    p.now = Date.parse('2026-10-15T12:00:00Z');
    p.ahead = 0;
    p.tick();
    p.set((s) => void (s.day.activeMs = HOUR));
    p.ahead = DAY;
    expect(p.refused({ type: 'outing.start', together: true })).toBe('sleepy');
  });

  it('costs the same Light and brings the same as an honest meeting', () => {
    const meet = (ahead: number) => {
      const p = Phone.withAccount();
      // a friend of the same rarity on both sides
      const from = p
        .onTheMap(p.now + ahead)
        .find(
          (x) => toy.speciesById.get(wildAt(toy, p.state, 0, x.slot, x.window, 0)!.speciesId)!.rarity === 'common',
        )!;
      p.turn(ahead).run({ type: 'purify.start', from, mode: 'steps' });
      p.soothe();
      const { wallet, light, stats, day, outing } = p.state;
      return { wallet, light, purified: [stats.purified, day.purified], walks: outing!.purified.length };
    };
    expect(meet(4 * DAY)).toEqual(meet(0));
  });

  it('nobody brings the guests of a festival out of another season, but its first days are near', () => {
    const guestsAfter = (ahead: number): number => {
      const p = Phone.withAccount(ADVENT).turn(ahead);
      let guests = 0;
      for (let i = 0; i < 60; i++) {
        p.set((s) => {
          s.personal = [];
          s.outing!.activeMs = 0;
          s.day.meters = 0;
        });
        p.walk(160);
        guests += p.state.personal.filter((x) => x.speciesId === 'snowflake').length;
      }
      return guests;
    };
    expect(guestsAfter(0)).toBe(0);
    expect(guestsAfter(6 * DAY)).toBeGreaterThan(5);
    // the same festival a year later
    expect(guestsAfter(370 * DAY)).toBe(0);
  });

  it('a time that is earlier, or none at all, changes nothing', () => {
    const p = Phone.withAccount();
    const [first] = p.onTheMap();
    const cmd = { type: 'purify.start', from: first!, mode: 'steps' } as const;
    const honest = execute(p.state, cmd, p.ctx);
    expect(execute(p.state, cmd, { ...p.ctx, shownAt: p.now - 3 * DAY })).toEqual(honest);
    for (const shownAt of [Number.NaN, Number.POSITIVE_INFINITY, 8e15, -1])
      expect(execute(p.state, cmd, { ...p.ctx, shownAt })).toMatchObject({ ok: false, error: 'invalid' });
  });
});

describe('a walk that ended because the clock jumped', () => {
  it('has ended for the server as well, and the next one goes on', () => {
    const p = Phone.withAccount();
    p.walk(200);
    p.ahead = DAY;
    p.wait(MINUTE);
    expect(p.tick().map((x) => x.type)).toContain('outing.ended');
    p.run({ type: 'outing.start', together: false });
    for (let i = 0; i < 5; i++) p.walk(60);
    expect(p.state.outing!.meters).toBe(300);
    // the clock is right again, and it is still the same walk
    p.ahead = 0;
    p.walk(60);
    expect(p.state.outing).toMatchObject({ meters: 360, seenAt: p.now });
    expect(p.state.outing).not.toHaveProperty('aheadBy');
  });
});

it('whatever somebody writes there, the player stays whole and nobody has two friends of one name', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = new Rng(seed);
    const p = Phone.withAccount().set((s) => void (s.light.current = 10));
    const joined = new Set<string>();
    for (let i = 0; i < 400; i++) {
      p.ahead = rng.chance(0.4) ? Math.round(rng.range(0, rng.pick([HOUR, DAY, 9 * DAY, 400 * DAY]))) : 0;
      p.wait(Math.round(later(p, rng)));
      const result = execute(p.state, likelyCommand(p, rng), p.ctx);
      if (!result.ok) continue;
      p.state = result.state;
      for (const e of result.events) {
        if (e.type !== 'purified') continue;
        expect(joined.has(e.creature.uid)).toBe(false);
        joined.add(e.creature.uid);
      }
      const next = execute(p.state, { type: 'tick', activeMs: 0 }, p.ctx);
      expect(next.ok && brokenPromises(next.state, toy, p.now), `family ${seed}, command ${i}`).toEqual([]);
    }
  }
  // four thousand commands: alone this takes three seconds, on a busy machine more than twice as long
}, 30_000);

describe('a phone that puts its own player right', () => {
  it('keeps what everything had left, and knows whom the family has met', () => {
    const p = Phone.withAccount();
    const { now } = p;
    p.set((s) => {
      s.boosts = [{ stat: 'thread', multiplier: 2, until: now + DAY + 10 * MINUTE }];
      s.claims = { 'w:1': now + DAY + HOUR, 's:3:1': now + HOUR };
    });
    const before = JSON.parse(JSON.stringify(p.state)) as typeof p.state;
    const from = { kind: 'wild', slot: 4, window: spawnWindow(now + DAY), ring: 0 } as const;
    const [[key, until]] = claimsIn({ type: 'purify.start', from, mode: 'steps' }) as [[string, number]];
    const right = withClockPutBack(p.state, DAY, now, { [key]: until });
    expect(right.boosts[0]!.until).toBe(now + 10 * MINUTE);
    expect(right.claims).toEqual({ 'w:1': now + HOUR, 's:3:1': now + HOUR, [key]: until });
    expect(until).toBeGreaterThan(now + DAY);
    expect(right.updatedAt).toBe(now);
    // the walk goes on where it really is
    expect(right.outing).toMatchObject({ seenAt: now, aheadBy: DAY });
    expect(right).toMatchObject({ wallet: before.wallet, creatures: before.creatures, day: before.day });
    expect(p.state).toEqual(before);
  });
});
