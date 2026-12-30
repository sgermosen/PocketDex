/** What all eight games have in common. Their rules know nothing about pictures: a test plays a whole game in a millisecond. */
import type { MiniGameSpec, Rng } from '@game/core';

/** States are never changed, every step makes a new one. `time` is in seconds. */
export interface Timed {
  time: number;
}

export interface Model<State extends Timed, Input> {
  /** Calm motion plays it like big buttons do: nothing flies and nothing closes in. */
  calmIsBig?: boolean;
  /** So does a screen reader: otherwise nobody could hear when it is time. */
  readerIsBig?: boolean;
  /** There is something to look at first, so the clock does not wait for a touch. */
  beginsAtOnce?(big: boolean): boolean;
  /** big = with buttons instead of gestures. It adds a way to play, the gesture still counts. */
  begin(spec: MiniGameSpec, rng: Rng, big: boolean): State;
  advance(state: State, ms: number): State;
  touch(state: State, input: Input): State;
  /** 0-1, how much is done. */
  share(state: State): number;
  /** 0-1, how well it went. Never shown to a child. */
  score(state: State): number;
  finished(state: State): boolean;
}

/** What is known about whoever plays. */
export interface Player {
  bigButtons: boolean;
  /** The helper of the youngest. */
  little: boolean;
  calm: boolean;
  /** A screen reader is on. */
  reader: boolean;
}
/** With things to touch instead of gestures? */
export const playsBig = (
  { calmIsBig = false, readerIsBig = false }: Pick<Model<never, never>, 'calmIsBig' | 'readerIsBig'>,
  { bigButtons, little, calm, reader }: Player,
): boolean => bigButtons || little || (calm && calmIsBig) || (reader && readerIsBig);
