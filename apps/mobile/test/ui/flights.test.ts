import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '../../src/ui/shell/flights.ts';
import {
  fingerAt,
  flyRewards,
  HANDFUL,
  landed,
  piecesFor,
  registerTarget,
  setFlightScreen,
  setHudThere,
  together,
  useFlights,
} from '../../src/ui/shell/flights.ts';

/** A pill of the HUD, 40 wide, at the given place. */
const pill = (x: number, y: number, width = 40): Place =>
  ({
    measureInWindow: (done: (x: number, y: number, w: number, h: number) => void) => done(x, y, width, 40),
  }) as unknown as Place;
const state = useFlights.getState;
const landAll = (): void => {
  for (const thing of [...state().flying]) landed(thing);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance'] });
  useFlights.setState({ flying: [], onTheWay: {}, arrived: {} });
  setFlightScreen({ width: 400, height: 800 });
  setHudThere(true);
  registerTarget('light', pill(200, 10));
  registerTarget('buttons', pill(300, 10));
  registerTarget('keeper', pill(10, 10));
  registerTarget('thread', null);
  registerTarget('bag', null);
});
afterEach(() => {
  // the next test begins long after this touch
  vi.advanceTimersByTime(60_000);
  vi.useRealTimers();
});

describe('rewards on their way', () => {
  it('a handful stands for a lot', () => {
    expect([1, 2, 5, 25, 100, 5_000, 1_000_000].map(piecesFor)).toEqual([1, 2, 5, 6, 7, 7, 7]);
    expect(piecesFor(0)).toBe(1);
    expect(HANDFUL).toBe(7);
  });

  it('the same things fly together', () => {
    expect(
      together([
        { icon: 'light', amount: 2, to: 'light' },
        { icon: 'buttons', amount: 5, to: 'buttons' },
        { icon: 'light', amount: 3, to: 'light' },
        { icon: 'thread', amount: 0, to: 'thread' },
      ]),
    ).toEqual([
      { icon: 'light', amount: 5, to: 'light' },
      { icon: 'buttons', amount: 5, to: 'buttons' },
    ]);
  });

  it('fly from a place on the screen to the middle of their pill', async () => {
    await flyRewards([{ icon: 'light', amount: 3, to: 'light' }]);
    expect(state().flying).toHaveLength(3);
    expect(state().flying[0]).toMatchObject({
      to: 'light',
      from: { x: 200, y: 368 },
      at: { x: 220, y: 30 },
      first: true,
    });
    expect(state().onTheWay.light).toBe(1);
    landAll();
    expect(state().flying).toEqual([]);
    expect(state().onTheWay.light).toBe(0);
    expect(state().arrived.light).toBe(3);
  });

  it('come out of the place that was touched, but never from outside of the glass', async () => {
    const light = [{ icon: 'light', amount: 1, to: 'light' }] as const;
    fingerAt({ x: 260, y: 500 });
    vi.advanceTimersByTime(400);
    await flyRewards(light);
    fingerAt({ x: 390, y: 795 });
    await flyRewards(light);
    // the way brings something while nobody has touched the phone for a while
    vi.advanceTimersByTime(5_000);
    await flyRewards(light);
    // somebody knows better
    fingerAt({ x: 260, y: 500 });
    await flyRewards(light, { x: 120, y: 130 });
    expect(state().flying.map(({ from }) => from)).toEqual([
      { x: 260, y: 500 },
      { x: 310, y: 710 },
      { x: 200, y: 368 },
      { x: 120, y: 130 },
    ]);
  });

  it('have nothing to do with the finger that closes the page where they waited', async () => {
    setHudThere(false);
    await flyRewards([{ icon: 'light', amount: 1, to: 'light' }]);
    fingerAt({ x: 60, y: 60 });
    setHudThere(true);
    await new Promise((done) => setTimeout(done, 0));
    expect(state().flying[0]?.from).toEqual({ x: 200, y: 368 });
  });

  it('the HUD knows of them before they have taken off', () => {
    void flyRewards([{ icon: 'light', amount: 3, to: 'light' }]);
    expect(state().flying).toEqual([]);
    expect(state().onTheWay.light).toBe(1);
  });

  it('wait while the HUD is away and grow into one flight', async () => {
    setHudThere(false);
    await flyRewards([{ icon: 'light', amount: 2, to: 'light' }]);
    await flyRewards([
      { icon: 'light', amount: 2, to: 'light' },
      { icon: 'buttons', amount: 10, to: 'buttons' },
    ]);
    expect(state().flying).toEqual([]);
    expect(state().onTheWay).toEqual({ light: 1, buttons: 1 });
    setHudThere(true);
    await new Promise((done) => setTimeout(done, 0));
    expect(state().flying.filter(({ to }) => to === 'light')).toHaveLength(4);
    landAll();
    expect(state().onTheWay).toEqual({ light: 0, buttons: 0 });
  });

  it('things go to the keeper when no bag is in sight', async () => {
    await flyRewards([{ icon: 'gift', amount: 1, to: 'bag' }]);
    expect(state().flying[0]).toMatchObject({ to: 'bag', at: { x: 30, y: 30 } });
  });

  it('a pill that appears because something is coming is still reached', async () => {
    const flight = flyRewards([{ icon: 'thread', amount: 1, to: 'thread' }]);
    registerTarget('thread', pill(300, 60));
    await flight;
    expect(state().flying[0]?.at).toEqual({ x: 320, y: 80 });
  });

  it('without a visible place nothing flies and no number waits', async () => {
    registerTarget('buttons', pill(0, 0, 0));
    await flyRewards([
      { icon: 'buttons', amount: 5, to: 'buttons' },
      { icon: 'thread', amount: 5, to: 'thread' },
    ]);
    expect(state().flying).toEqual([]);
    expect(state().onTheWay).toEqual({ buttons: 0, thread: 0 });
  });
});
