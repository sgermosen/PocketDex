/**
 * Which squares of the map are asked for, and when. The number of a square is all that ever leaves this phone, and even that only for a place
 * where somebody has stopped to look: whoever wipes across a country leaves no trail on our server. Pure, the phone and the time come from outside.
 */
import type { AtlasPack } from '@game/core';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import type { Timers } from '../../services/shared/timing.ts';
import { backoff } from '../../services/shared/timing.ts';
import type { CutSquare } from './cells.ts';
import { cut } from './cells.ts';
import { MOST_SQUARES } from './placing.ts';

/** So long the map has to rest. */
const REST_MS = 400;
/** A square that did not come is asked for again while somebody still looks at its place: a map that nobody has asked for before takes a while. */
const AGAIN_MS = { first: 8_000, longest: 60_000 } as const;

export interface SquaresState {
  /** All squares that can be painted. */
  here: readonly CutSquare[];
  /** Who has made the map of those in the window. */
  credit: string;
  /**
   * Of those in the window: all of them are there, some are still on their way, or did not come and are asked for again.
   * none = nobody has made a map of the middle yet.
   */
  streets: 'here' | 'coming' | 'missing' | 'none';
}
export interface SquaresDeps {
  load(id: string): Promise<AtlasPack>;
  timers: Timers;
}

export function createSquares({ load, timers }: SquaresDeps) {
  const store = createStore<SquaresState>(() => ({ here: [], credit: '', streets: 'coming' }));
  /** In the order in which they were seen last. */
  const known = new Map<string, { pack: AtlasPack; square: CutSquare }>();
  const underWay = new Set<string>();
  /** Did not come the last time. They stay here until they do, so that the words on the map do not change to and fro. */
  const lost = new Set<string>();
  /** There is no map of these. Asking again does not bring one, and all homes behind the same connection share their questions. */
  const blank = new Set<string>();
  let wanted: readonly string[] = [];
  let resting: unknown = null;
  let waiting: unknown = null;
  let tries = 0;
  let looked = false;
  /** Somebody has the map before their eyes. */
  let watched = false;

  function tell(): void {
    const { here: before } = store.getState();
    const now = [...known.values()].map(({ square }) => square);
    const missing = wanted.filter((id) => !known.has(id) && !blank.has(id));
    const makers = wanted.flatMap((id) => known.get(id)?.pack.attribution || []);
    store.setState({
      here: now.length === before.length && now.every((one) => before.includes(one)) ? before : now,
      credit: [...new Set(makers)].join(' · '),
      streets: missing.length
        ? missing.some((id) => !lost.has(id))
          ? 'coming'
          : 'missing'
        : wanted.some((id, i) => i === 0 && blank.has(id))
          ? 'none'
          : 'here',
    });
  }
  function drop(): void {
    for (const id of known.keys()) {
      if (known.size <= MOST_SQUARES) return;
      if (!wanted.includes(id)) known.delete(id);
    }
  }
  async function bring(id: string): Promise<void> {
    underWay.add(id);
    try {
      const pack = await load(id);
      known.set(id, { pack, square: cut(pack) });
      lost.delete(id);
      tries = 0;
      drop();
    } catch (error) {
      if (error instanceof NetError && error.code === 'notFound') blank.add(id);
      else {
        lost.add(id);
        if (watched && wanted.includes(id)) later();
      }
    } finally {
      underWay.delete(id);
      tell();
    }
  }
  function look(): void {
    if (!watched) return;
    stopTimers();
    for (const id of wanted) if (!known.has(id) && !blank.has(id) && !underWay.has(id)) void bring(id);
    tell();
  }
  function later(): void {
    if (waiting !== null) return;
    waiting = timers.set(look, backoff(tries++, AGAIN_MS.first, AGAIN_MS.longest));
  }
  function stopTimers(): void {
    timers.clear(resting);
    timers.clear(waiting);
    resting = waiting = null;
  }

  return {
    store,
    /** The map rests, and these squares can be seen. The first time somebody opens it nobody has to wait. */
    want(ids: readonly string[]): void {
      stopTimers();
      watched = true;
      wanted = ids;
      tries = 0;
      for (const id of ids) {
        const one = known.get(id);
        if (!one) continue;
        known.delete(id);
        known.set(id, one);
      }
      if (looked) resting = timers.set(look, REST_MS);
      else look();
      looked = true;
      tell();
    },
    /** Now, because the network is back. */
    again: look,
    /** As they came, for the globe that is placed on them. */
    packs: (): AtlasPack[] => [...known.values()].map(({ pack }) => pack),
    /** Nobody looks any more. What is on its way may still come, but it is not asked for again. */
    stop(): void {
      watched = false;
      stopTimers();
    },
  };
}
export type Squares = ReturnType<typeof createSquares>;
