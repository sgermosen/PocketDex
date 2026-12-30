/** One round of a soothing game without any picture: the first touch, the clock, "that is enough", and the end. */
import type { MiniGameSpec, Rng } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { Model, Timed } from './models/model.ts';
import { FRAME } from './numbers.ts';

/**
 * waits = for the first touch, plays = the clock of the game runs, rejoices = a small celebration, fades = there is nothing to celebrate and it
 * goes away softly, over = nothing to be seen any more.
 */
export type Phase = 'waits' | 'plays' | 'rejoices' | 'fades' | 'over';

export interface Moment<State> {
  game: State;
  phase: Phase;
  /** A touch has meant something, so the glove that shows how can go. */
  touched: boolean;
  /** The game can be ended by hand now. */
  enough: boolean;
}

export interface Round<State extends Timed, Input> {
  store: StoreApi<Moment<State>>;
  /** Big buttons: with things to touch instead of gestures. */
  big: boolean;
  /** One frame. counts = the clock of the game has moved as well: the picture and the rules share one clock. */
  tick(ms: number, counts: boolean): void;
  touch(input: Input): void;
  /** "That is enough." */
  stop(): void;
  share(): number;
  score(): number;
}

export interface RoundOptions<State extends Timed, Input> {
  model: Model<State, Input>;
  spec: MiniGameSpec;
  rng: Rng;
  big: boolean;
}

export function startRound<State extends Timed, Input>({
  model,
  spec,
  rng,
  big,
}: RoundOptions<State, Input>): Round<State, Input> {
  const store = createStore<Moment<State>>(() => ({
    game: model.begin(spec, rng, big),
    phase: model.beginsAtOnce?.(big) ? 'plays' : 'waits',
    touched: false,
    enough: false,
  }));
  /** Seconds since the game was there, and since it was finished. */
  let seen = 0;
  let ended = 0;

  const score = (): number => model.score(store.getState().game);
  const end = (): void => store.setState({ phase: score() > 0 ? 'rejoices' : 'fades' });

  return {
    store,
    big,
    share: () => model.share(store.getState().game),
    score,
    stop() {
      const { phase } = store.getState();
      if (phase === 'waits' || phase === 'plays') end();
    },
    touch(input) {
      const { phase, game, touched } = store.getState();
      if (phase !== 'waits' && phase !== 'plays') return;
      const next = model.touch(game, input);
      store.setState({ game: next, phase: 'plays', touched: touched || next !== game });
      if (model.finished(next)) end();
    },
    tick(ms, counts) {
      const { phase, game, enough } = store.getState();
      if (phase === 'over') return;
      seen += ms / 1000;
      if (phase === 'rejoices' || phase === 'fades') {
        ended += ms / 1000;
        if (ended >= (phase === 'fades' ? FRAME.fade : FRAME.joy)) store.setState({ phase: 'over' });
        return;
      }
      if (!enough && seen >= FRAME.enough) store.setState({ enough: true });
      if (phase === 'waits') {
        if (seen >= FRAME.waits) store.setState({ phase: 'plays' });
        return;
      }
      if (!counts) return;
      const next = model.advance(game, ms);
      store.setState({ game: next });
      if (model.finished(next)) end();
    },
  };
}
