/** The frame around every game: when it begins, when it may be ended, and that it tells its score exactly once. */
import { miniGameFor, Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { bigBreaths } from '../../src/games/models/big-breaths.ts';
import type { Timed } from '../../src/games/models/model.ts';
import { nightLights } from '../../src/games/models/row.ts';
import { statue } from '../../src/games/models/statue.ts';
import { warmHeart } from '../../src/games/models/warm-heart.ts';
import { roomOf } from '../../src/games/room.ts';
import type { Phase, Round } from '../../src/games/round.ts';
import { startRound } from '../../src/games/round.ts';
import { ROOMS } from './rooms.ts';

const heart = () =>
  startRound({ model: warmHeart, spec: miniGameFor('gloomy', 'little', 'common'), rng: new Rng(7), big: false });
const wait = <State extends Timed>(round: Round<State, never>, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 50); i++) round.tick(20, round.store.getState().phase === 'plays');
};
const phases = <State extends Timed>(round: Round<State, never>): Phase[] => {
  const seen: Phase[] = [round.store.getState().phase];
  round.store.subscribe(({ phase }) => {
    if (seen[seen.length - 1] !== phase) seen.push(phase);
  });
  return seen;
};

describe('a round', () => {
  it('waits for the first touch, at the latest four seconds', () => {
    const slow = heart();
    wait(slow, 3.9);
    expect(slow.store.getState()).toMatchObject({ phase: 'waits', touched: false, game: { time: 0 } });
    wait(slow, 1.1);
    expect(slow.store.getState()).toMatchObject({ phase: 'plays', touched: false });
    expect(slow.store.getState().game.time).toBeCloseTo(1);

    const quick = heart();
    quick.touch({ rub: 10 });
    expect(quick.store.getState()).toMatchObject({ phase: 'plays', touched: true });
  });

  it('begins at once when there is something to look at', () => {
    const spec = miniGameFor('scared', 'little', 'common');
    const lights = startRound({ model: nightLights, spec, rng: new Rng(7), big: false });
    expect(lights.store.getState().phase).toBe('plays');
    const shy = miniGameFor('shy', 'little', 'common');
    const start = (big: boolean) => startRound({ model: statue, spec: shy, rng: new Rng(7), big }).store.getState();
    expect(start(true).phase).toBe('plays');
    expect(start(false).phase).toBe('waits');
  });

  it('keeps the glove until a touch has meant something', () => {
    const spec = miniGameFor('scared', 'little', 'common');
    const lights = startRound({ model: nightLights, spec, rng: new Rng(7), big: false });
    const [first] = lights.store.getState().game.order;
    // the lanterns are still being shown
    lights.touch({ choose: first! });
    expect(lights.store.getState()).toMatchObject({ touched: false, game: { at: 0 } });
    while (lights.store.getState().game.showing !== null) lights.tick(20, true);
    lights.touch({ choose: first! });
    expect(lights.store.getState()).toMatchObject({ touched: true, game: { at: 1 } });
  });

  it('counts only the time that the picture has moved as well', () => {
    const round = heart();
    round.touch({ rub: 10 });
    round.tick(50, false);
    expect(round.store.getState().game.time).toBe(0);
    round.tick(50, true);
    expect(round.store.getState().game.time).toBeCloseTo(0.05);
  });

  it('may be ended by hand after eight seconds, with what was reached', () => {
    const round = heart();
    const seen = phases(round);
    round.touch({ rub: 200 });
    wait(round, 7.9);
    expect(round.store.getState().enough).toBe(false);
    round.touch({ rub: 200 });
    wait(round, 0.2);
    expect(round.store.getState().enough).toBe(true);
    round.stop();
    round.stop();
    expect(round.score()).toBeGreaterThan(0);
    wait(round, 1);
    expect(seen).toEqual(['waits', 'plays', 'rejoices', 'over']);
  });

  it('rejoices for a moment when everything is done, and takes no touch any more', () => {
    const round = heart();
    const seen = phases(round);
    for (let i = 0; i < 1_000 && round.store.getState().phase !== 'rejoices'; i++) {
      round.touch({ rub: 40 });
      round.tick(20, true);
    }
    expect(round.score()).toBe(1);
    const { game } = round.store.getState();
    round.touch({ rub: 40 });
    wait(round, 0.5);
    expect(round.store.getState()).toMatchObject({ phase: 'rejoices', game });
    wait(round, 0.2);
    expect(seen).toEqual(['waits', 'plays', 'rejoices', 'over']);
  });

  it('goes away softly and without any joy when nobody has played', () => {
    const spec = miniGameFor('grumpy', 'little', 'common');
    const round = startRound({ model: bigBreaths, spec, rng: new Rng(7), big: false });
    const seen = phases(round);
    wait(round, 40);
    expect(seen).toEqual(['waits', 'plays', 'fades', 'over']);
    expect(round.score()).toBe(0);
  });
});

describe('the room', () => {
  const window = { width: 390, height: 844, above: 47, below: 34 };
  it('leaves the corners free and keeps away from the edges of the phone', () => {
    const { top, hands, middle, scale } = roomOf({ origin: { x: 0, y: 0 }, width: 390, height: 844, window });
    expect(top).toBe(119);
    expect(middle.y).toBe(422);
    expect(hands.top).toBe(563);
    expect(hands.bottom).toBe(798);
    expect(scale).toBe(1);
  });
  it('begins at once where a screen has its own row of buttons and its own edge below', () => {
    const { top, hands, screen } = roomOf({ origin: { x: 0, y: 124 }, width: 390, height: 670, window });
    expect(top).toBe(0);
    expect(hands.bottom).toBe(670);
    // the night reaches behind this row and down to the edge of the phone
    expect(screen).toEqual({ left: 0, top: -124, width: 390, height: 844 });
  });
  it.each(ROOMS)('has a third for the hands on %s', (_, { height, hands, scale }) => {
    expect(hands.top).toBeGreaterThanOrEqual((height * 2) / 3 - 1);
    expect(hands.bottom - hands.top).toBeGreaterThan(140);
    expect(scale).toBeGreaterThan(0.7);
    expect(scale).toBeLessThanOrEqual(1.8);
  });
});
