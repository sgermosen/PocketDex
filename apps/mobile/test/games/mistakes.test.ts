/** Nobody is perfect: a small mistake costs a little and never everything, and wild hands are not better than gentle ones. */
import type { MoodId } from '@game/core';
import { MINI_GAMES, miniGameFor, Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { bigBreaths } from '../../src/games/models/big-breaths.ts';
import { lullaby } from '../../src/games/models/lullaby.ts';
import { copycat, hint, nightLights, repeated, shown } from '../../src/games/models/row.ts';
import type { StatueInput } from '../../src/games/models/statue.ts';
import { statue } from '../../src/games/models/statue.ts';
import { tickleBubbles } from '../../src/games/models/tickle-bubbles.ts';
import { ringAt, tippyTap } from '../../src/games/models/tippy-tap.ts';
import { warmHeart } from '../../src/games/models/warm-heart.ts';
import { breathe, FRAME_MS, hop, playOn } from './robots.ts';

const spec = (mood: MoodId, helper: 'little' | 'classic' | 'explorer' = 'classic') =>
  miniGameFor(mood, helper, 'common');
const rng = () => new Rng(7);

describe('big breaths', () => {
  const late = (seconds: number, big = false) =>
    bigBreaths.score(playOn(bigBreaths, bigBreaths.begin(spec('grumpy'), rng(), big), (s) => breathe(seconds)(s, big)));

  it('gives time to answer after every change', () => {
    expect(late(0.35)).toBeCloseTo(1);
    expect(late(0.8)).toBeGreaterThan(0.8);
    expect(late(0.8)).toBeLessThan(1);
  });
  it('one touch at each change is enough with big buttons, a late one counts a little less', () => {
    expect(late(0.7, true)).toBe(1);
    expect(late(1.2, true)).toBeCloseTo(0.6);
  });
  it('a touch shortly before the change belongs to it', () => {
    const start = bigBreaths.begin(spec('grumpy'), rng(), true);
    const almost = bigBreaths.advance(start, (start.inward - 0.2) * 1000);
    const touched = bigBreaths.touch(bigBreaths.touch(almost, { down: true }), { down: false });
    expect(bigBreaths.advance(touched, 400).answers.out).toBe(1);
  });
  it('somebody who never lets go still helps', () => {
    const end = playOn(bigBreaths, bigBreaths.begin(spec('grumpy'), rng(), false), ({ holding }) =>
      holding ? [] : [{ down: true }],
    );
    expect(bigBreaths.score(end)).toBeGreaterThan(0.3);
    expect(bigBreaths.score(end)).toBeLessThan(0.6);
  });
});

describe('warm heart', () => {
  const start = warmHeart.begin(spec('gloomy'), rng(), false);

  it('a wild hand is not quicker than a gentle one', () => {
    const time = (points: number) => playOn(warmHeart, start, () => [{ rub: points }]).time;
    expect(time(200)).toBeCloseTo(time(12), 1);
  });
  it('cools down slowly, but what was full stays full', () => {
    const state = { ...start, warm: 6 };
    expect(warmHeart.advance(state, 900).warm).toBe(6);
    let later = state;
    for (let i = 0; i < 40; i++) later = warmHeart.advance(later, 100);
    expect(later.warm).toBeCloseTo(5.25, 1);
    for (let i = 0; i < 90; i++) later = warmHeart.advance(later, 100);
    expect(later.warm).toBe(5);
  });
});

describe('statue', () => {
  const start = statue.begin(spec('shy'), rng(), false);
  const at = { x: 50, y: 50 };
  const passes = (state: ReturnType<typeof statue.begin>, seconds: number) => {
    let now = state;
    for (let i = 0; i < seconds * 10; i++) now = statue.advance(now, 100);
    return now;
  };

  it('hides when the finger moves or goes away, comes back, and nothing is lost', () => {
    let state = passes(statue.touch(start, { at }), 1.5);
    expect(state.mood).toBe('peeks');
    const { peeked } = state;
    expect(statue.touch(state, { at: { x: 58, y: 56 } })).toBe(state);
    state = statue.touch(state, { at: { x: 80, y: 50 } });
    expect(state.mood).toBe('ducks');
    expect(passes(state, 0.6).mood).toBe('ducks');
    state = passes(state, 1);
    expect(state.mood).toBe('peeks');
    expect(state.peeked).toBeGreaterThanOrEqual(peeked);

    state = statue.touch(state, { lift: true });
    expect(passes(state, 3).mood).toBe('ducks');
    expect(passes(statue.touch(state, { at }), 1).mood).toBe('peeks');
  });
  it('a hand that is lifted twice still sees almost everything', () => {
    let lifts = 0;
    const end = playOn(statue, start, (state): StatueInput[] => {
      if (!state.rests) return state.mood === 'ducks' && state.waits > 0 ? [] : [{ at }];
      if (state.time > (lifts + 1) * 4 && lifts < 2) {
        lifts++;
        return [{ lift: true }];
      }
      return [];
    });
    expect(statue.score(end)).toBeGreaterThan(0.9);
  });
  it('with hands off a touch is a surprise, and a finger that rests still is forgiven', () => {
    let state = passes(statue.begin(spec('shy'), rng(), true), 1.5);
    expect(state.mood).toBe('peeks');
    state = statue.touch(state, { at });
    expect(state.mood).toBe('ducks');
    expect(passes(state, 1).mood).toBe('peeks');
  });
});

describe('night lights and copycat', () => {
  it('shows every lantern once and in the order that is wanted', () => {
    let state = nightLights.begin(spec('scared', 'explorer'), rng(), false);
    const seen: number[] = [];
    let last: number | null = null;
    while (state.showing !== null) {
      state = nightLights.advance(state, FRAME_MS);
      const now = shown(state)?.choice ?? null;
      if (now !== null && now !== last) seen.push(now);
      last = now;
    }
    expect(seen).toEqual(state.order);
    expect(new Set(seen).size).toBe(state.choices);
  });
  it('with big buttons there are at most four lanterns, never the same one twice in a row', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { order, choices } = nightLights.begin(miniGameFor('scared', 'explorer', 'legendary'), new Rng(seed), true);
      expect(choices).toBe(4);
      expect(order).toHaveLength(7);
      expect(order.every((one, i) => one !== order[i - 1])).toBe(true);
    }
  });
  it('never dances the same move three times in a row', () => {
    for (let seed = 0; seed < 60; seed++) {
      const { order } = copycat.begin(miniGameFor('curious', 'explorer', 'legendary'), new Rng(seed), false);
      expect(order.some((one, i) => one === order[i - 1] && one === order[i - 2])).toBe(false);
    }
  });
  it('another lantern costs only its own place, and then the right one is shown', () => {
    let wrong = false;
    const end = playOn(nightLights, nightLights.begin(spec('scared'), rng(), false), (state) => {
      const { showing, at, order, choices, waits } = state;
      if (showing !== null || waits < 0.4) return [];
      if (at === 1 && !wrong) {
        wrong = true;
        return [{ choose: (order[1]! + 1) % choices }];
      }
      expect(hint(state)).toBe(at === 1 ? order[1] : null);
      return [{ choose: order[at]! }];
    });
    expect(nightLights.score(end)).toBe(0.75);
    expect(nightLights.share(end)).toBe(1);
  });
  it('a lantern that was right stays lit when somebody touches it once more', () => {
    let state = { ...nightLights.begin(spec('scared'), rng(), false), showing: null };
    const [first, ...others] = state.order;
    for (let i = 0; i < 2; i++) state = { ...nightLights.touch(state, { choose: first! }), showing: null };
    expect(state.last?.right).toBe(false);
    expect(repeated(state, first!)).toBe(true);
    expect(others.some((one) => repeated(state, one))).toBe(false);
  });
  it('helps whoever waits, so everybody can finish it', () => {
    const end = playOn(copycat, copycat.begin(spec('curious'), rng(), false), (state) => {
      const right = hint(state);
      return right === null ? [] : [{ choose: right }];
    });
    expect(copycat.share(end)).toBe(1);
    expect(copycat.score(end)).toBe(1);
  });
  it('shows what is left again as often as somebody asks, and it costs no time', () => {
    let state = playOn(nightLights, nightLights.begin(spec('scared'), rng(), false), null);
    state = { ...state, time: 5, at: 1, showing: null };
    for (let i = 0; i < 5; i++) {
      state = nightLights.touch(state, { again: true });
      const seen = new Set<number>();
      while (state.showing !== null) {
        state = nightLights.advance(state, FRAME_MS);
        const now = shown(state);
        if (now) seen.add(now.place);
      }
      expect([...seen]).toEqual([1, 2, 3]);
    }
    expect(state.time).toBe(5);
  });
});

describe('tickle bubbles', () => {
  it('one in five has a cold, never the first and never two in a row, and never more than five are in the air', () => {
    for (const big of [false, true]) {
      let state = tickleBubbles.begin(spec('silly', 'explorer'), rng(), big);
      expect(state.coming.filter((one) => one.cold)).toHaveLength(state.coming.length / 5);
      expect(state.coming[0]!.cold).toBe(false);
      expect(state.coming.some((one, i) => one.cold && state.coming[i + 1]?.cold)).toBe(false);
      while (!tickleBubbles.finished(state)) {
        state = tickleBubbles.advance(state, 50);
        expect(state.air.length).toBeLessThanOrEqual(big ? 3 : 5);
        if (big) expect(new Set(state.air.map((one) => one.x)).size).toBe(state.air.length);
      }
    }
  });
  it('shows whoever waits only what laughs, one after the other, and each of them for its whole life', () => {
    for (const helper of ['little', 'classic', 'explorer'] as const)
      for (let seed = 0; seed < 40; seed++) {
        let state = tickleBubbles.begin(spec('silly', helper), new Rng(seed), true);
        let without = 0;
        while (!tickleBubbles.finished(state)) {
          const before = state.asks;
          state = tickleBubbles.advance(state, 50);
          const { asks, air, time } = state;
          without = asks ? 0 : without + 50;
          expect(without).toBeLessThan(1_500);
          if (asks === before) continue;
          if (before) expect(air).not.toContain(before);
          if (asks) expect(asks).toMatchObject({ cold: false, born: time });
        }
      }
  });
  it('a sneeze is funny and costs almost nothing', () => {
    let sneezed = false;
    const end = playOn(tickleBubbles, tickleBubbles.begin(spec('silly'), rng(), false), ({ air, time }) => {
      const ripe = air.filter((one) => time - one.born > 0.5 && (!one.cold || !sneezed));
      if (ripe.some((one) => one.cold)) sneezed = true;
      return ripe.map((one) => ({ pop: one.id }));
    });
    expect(end.sneezed).toBe(1);
    expect(tickleBubbles.score(end)).toBeCloseTo(0.9);
  });
});

describe('tippy tap', () => {
  const late = (seconds: number, big = false) =>
    tippyTap.score(playOn(tippyTap, tippyTap.begin(spec('jumpy'), rng(), big), (s) => hop(seconds)(s, big)));

  it('every touch counts, one that fits counts most', () => {
    expect(late(0.1)).toBe(1);
    expect(late(-0.2)).toBeCloseTo(0.7);
    expect(late(-0.6)).toBeCloseTo(0.3);
  });
  it('has more patience with big buttons', () => {
    expect(late(0.18, true)).toBe(1);
    expect(late(-0.36, true)).toBeCloseTo(0.7);
  });
  it('whoever touches all the time is not better than somebody who waits for the ring', () => {
    const wild = playOn(tippyTap, tippyTap.begin(spec('jumpy'), rng(), false), () => ['tap']);
    expect(tippyTap.score(wild)).toBeLessThan(1);
  });
  it('closes one ring after the other, and each one fits at its hop', () => {
    const { gap, closes, steps } = tippyTap.begin(spec('jumpy'), rng(), false);
    expect(ringAt(0, gap, closes, steps).closed).toBeLessThan(0);
    for (let i = 0; i < steps; i++) {
      expect(ringAt((i + 1) * gap, gap, closes, steps)).toEqual({ hop: i, closed: 1 });
      expect(ringAt((i + 1) * gap - closes / 2, gap, closes, steps)).toMatchObject({ hop: i });
    }
  });
});

describe('lullaby', () => {
  const start = lullaby.begin(spec('sleepy'), rng(), false);
  /** Moves this far in this time and lifts the finger. */
  const swipe = (state: typeof start, points: number, seconds: number) => {
    let now = lullaby.touch(state, { move: 0 });
    for (let i = 0; i < 10; i++)
      now = lullaby.advance(lullaby.touch(now, { move: points / 10 }), (seconds / 10) * 1000);
    return lullaby.touch(now, { lift: true });
  };

  it('counts a slow and long swing, in both directions', () => {
    expect(swipe(start, 130, 1.2).swings).toBe(1);
    expect(swipe(swipe(start, 130, 1.2), -130, 1.2).swings).toBe(2);
    expect(swipe(start, 80, 1.2)).toMatchObject({ swings: 0, hasty: 0 });
  });
  it('asks for more calm when somebody is in a hurry, but not every time, and lets Wick finish what he says', () => {
    expect(swipe(start, 200, 0.2)).toMatchObject({ swings: 0, hasty: 0 });
    const once = swipe(lullaby.advance(start, 2_500), 200, 0.2);
    expect(once).toMatchObject({ swings: 0, hasty: 1 });
    expect(swipe(lullaby.advance(once, 4_500), -200, 0.2).hasty).toBe(1);
    expect(swipe(lullaby.advance(once, 5_000), -200, 0.2).hasty).toBe(2);
  });
  it('a hand that trembles still rocks', () => {
    let state = lullaby.touch(start, { move: 0 });
    for (let i = 0; i < 40; i++) state = lullaby.advance(lullaby.touch(state, { move: i % 3 === 2 ? -3 : 6 }), 30);
    expect(state.swings).toBe(1);
  });
  it('with big buttons moon and star take turns', () => {
    let state = lullaby.begin(spec('sleepy'), rng(), true);
    state = lullaby.touch(state, { cushion: 1 });
    expect(state.swings).toBe(0);
    state = lullaby.touch(state, { cushion: 0 });
    expect(state).toMatchObject({ swings: 1, cushion: 1 });
    expect(lullaby.touch(state, { cushion: 1 }).swings).toBe(1);
    const later = lullaby.touch(lullaby.advance(state, 3_000), { cushion: 1 });
    expect(lullaby.touch(later, { cushion: 0 })).toMatchObject({ swings: 2, hasty: 1 });
    expect(lullaby.touch(lullaby.advance(state, 1_100), { cushion: 1 }).swings).toBe(2);
  });
});

it('has rules for every feeling', () => {
  expect(Object.keys(MINI_GAMES)).toHaveLength(8);
});
