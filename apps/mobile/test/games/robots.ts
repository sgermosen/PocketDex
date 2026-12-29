/** Hands that play the soothing games perfectly, for tests. They see what a child sees and touch when it is time. */
import type { MiniGameId } from '@game/core';
import type { BreathInput, Breaths } from '../../src/games/models/big-breaths.ts';
import { breathAt } from '../../src/games/models/big-breaths.ts';
import { MODELS } from '../../src/games/models/index.ts';
import type { Lullaby, LullabyInput } from '../../src/games/models/lullaby.ts';
import type { Model, Timed } from '../../src/games/models/model.ts';
import type { Row, RowInput } from '../../src/games/models/row.ts';
import type { Statue, StatueInput } from '../../src/games/models/statue.ts';
import type { BubbleInput, Bubbles } from '../../src/games/models/tickle-bubbles.ts';
import type { Taps } from '../../src/games/models/tippy-tap.ts';
import type { Warmth, WarmthInput } from '../../src/games/models/warm-heart.ts';

/** What this hand does now. `big` = it only knows the buttons. */
export type Robot<State, Input> = (state: State, big: boolean) => Input[];
export const FRAME_MS = 16;
const FRAME = FRAME_MS / 1000;

const breathe =
  (late = 0): Robot<Breaths, BreathInput> =>
  (state, big) => {
    const { index, inhaling } = breathAt(state.time, state.length, state.inward);
    const since = state.time - index * state.length - (inhaling ? 0 : state.inward);
    if (big) return since >= late && since <= late + FRAME * 1.01 ? [{ down: true }, { down: false }] : [];
    return since >= late && state.holding !== inhaling ? [{ down: inhaling }] : [];
  };
const rub: Robot<Warmth, WarmthInput> = (_, big) => (big ? [{ pat: true }] : [{ rub: 1_500 * FRAME }]);
const rest: Robot<Statue, StatueInput> = (state, big) => (big || state.rests ? [] : [{ at: { x: 60, y: 60 } }]);
const repeat: Robot<Row, RowInput> = ({ showing, at, order, waits }) =>
  showing === null && waits > 0.4 ? [{ choose: order[at]! }] : [];
const pop: Robot<Bubbles, BubbleInput> = ({ air, time }) =>
  air.filter((one) => !one.cold && time - one.born > 0.5).map((one) => ({ pop: one.id }));
const hop =
  (late = 0): Robot<Taps, 'tap'> =>
  ({ time, gap, steps }) => {
    const next = Math.round((time - late) / gap);
    return next >= 1 && next <= steps && Math.abs(time - late - next * gap) <= FRAME / 2 ? ['tap'] : [];
  };
/** 130 points one way, then back, a little slower than needed. */
const rock: Robot<Lullaby, LullabyInput> = ({ stroke, slow, cushion }, big) => {
  if (big) return [{ cushion }];
  const step = (130 / (slow * 1.1)) * FRAME;
  const way = stroke?.way ?? 0;
  if (Math.abs(way) >= 130) return [{ move: -Math.sign(way) * 12 }];
  return [{ move: way < 0 ? -step : step }];
};

/** Every game has a state of its own. Whoever plays all of them in a loop knows only that there is one. */
export const PERFECT = {
  'big-breaths': breathe(),
  'warm-heart': rub,
  statue: rest,
  'night-lights': repeat,
  'tickle-bubbles': pop,
  'tippy-tap': hop(),
  copycat: repeat,
  lullaby: rock,
} as unknown as Record<MiniGameId, Robot<unknown, unknown>>;
export { breathe, hop };

export const modelOf = (id: MiniGameId): Model<Timed, unknown> => MODELS[id] as unknown as Model<Timed, unknown>;

/** Plays until the end. No hand = nobody touches anything. */
export function playOn<State extends Timed, Input>(
  model: Model<State, Input>,
  start: State,
  hand: ((state: State) => Input[]) | null,
): State {
  let state = start;
  for (let i = 0; i < 60_000 / FRAME_MS && !model.finished(state); i++) {
    state = model.advance(state, FRAME_MS);
    for (const input of hand?.(state) ?? []) state = model.touch(state, input);
  }
  return state;
}
