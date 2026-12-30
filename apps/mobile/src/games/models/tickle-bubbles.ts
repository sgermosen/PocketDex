/** Silly: laughing bubbles want to be popped. One in five has a cold. */
import type { Rng } from '@game/core';
import { BUBBLES } from '../numbers.ts';
import type { Model, Timed } from './model.ts';

export interface Bubble {
  id: number;
  /** Seconds on the clock of the game. The first one is a little older than the game. */
  born: number;
  /** Seconds until it is gone by itself. */
  life: number;
  /** 0-1 from the left edge to the right one. With fixed places the number of the place. */
  x: number;
  /** It is square, has a red nose, and sneezes. */
  cold: boolean;
}
export interface Bubbles extends Timed {
  seconds: number;
  steps: number;
  /** Fixed places instead of rising bubbles. */
  fixed: boolean;
  life: number;
  /** What comes, in this order. Made at the beginning, so that the same number gives the same game. */
  coming: ReadonlyArray<Pick<Bubble, 'x' | 'cold'>>;
  born: number;
  air: readonly Bubble[];
  /** The one that is shown to whoever does not know what to do. It laughs, and it is the same one from the moment it comes until it is gone. */
  asks: Bubble | null;
  /** Seconds on the clock from which the next one may come; with fixed places one number for each place. */
  next: readonly number[];
  popped: number;
  sneezed: number;
  /** The last one that was touched, for its answer. */
  last: { bubble: Bubble; at: number } | null;
}
export interface BubbleInput {
  pop: number;
}

/** More than anybody can pop. */
const MANY = 80;

/** One of every five has a cold, but never the first of them: so a game begins with a laugh, and no two of them come in a row. */
function guests(rng: Rng): Array<Pick<Bubble, 'x' | 'cold'>> {
  const all: Array<Pick<Bubble, 'x' | 'cold'>> = [];
  let cold = 0;
  let x = 0.5;
  for (let i = 0; i < MANY; i++) {
    if (i % BUBBLES.sneezy === 0) cold = i + rng.int(1, BUBBLES.sneezy - 1);
    // the next one rises somewhere else: at least a third of the way further on, round the corner
    x = (x + rng.range(0.3, 0.7)) % 1;
    all.push({ x, cold: i === cold });
  }
  return all;
}

export const tickleBubbles: Model<Bubbles, BubbleInput> = {
  calmIsBig: true,
  begin: ({ seconds, steps, speed }, rng, big) => {
    const life = (big ? BUBBLES.stays : BUBBLES.rise) / speed;
    // in fixed places only so many can be popped as can come
    const rounds = Math.floor((seconds - 1) / (life + BUBBLES.pause));
    const most = Math.floor((rounds * BUBBLES.places * (BUBBLES.sneezy - 1)) / BUBBLES.sneezy);
    // one is there from the beginning: it hovers in the middle and waits for the first finger
    const first: Bubble = big
      ? { id: 0, born: 0, life, x: 1, cold: false }
      : { id: 0, born: -life * BUBBLES.hovers, life, x: 0.5, cold: false };
    return {
      time: 0,
      seconds,
      steps: big ? Math.min(steps, most) : steps,
      fixed: big,
      life,
      coming: guests(rng),
      born: 1,
      air: [first],
      asks: first,
      next: big ? Array.from({ length: BUBBLES.places }, (_, i) => i * 0.45) : [0],
      popped: 0,
      sneezed: 0,
      last: null,
    };
  },
  advance: (state, ms) => {
    const time = state.time + ms / 1000;
    let { born } = state;
    const next = [...state.next];
    let air = state.air;
    const gone = air.filter((one) => time >= one.born + one.life);
    if (gone.length) {
      air = air.filter((one) => !gone.includes(one));
      if (state.fixed) for (const one of gone) next[one.x] = time + BUBBLES.pause;
    }
    let asks = state.asks && air.includes(state.asks) ? state.asks : null;
    const arrives = (x: number): void => {
      const { cold } = state.coming[born % MANY]!;
      const bubble: Bubble = { id: born, born: time, life: state.life, x, cold };
      air = [...air, bubble];
      if (!cold) asks ??= bubble;
      born++;
    };
    if (state.fixed) {
      for (let place = 0; place < next.length; place++)
        if (time >= next[place]! && !air.some((one) => one.x === place)) arrives(place);
    } else if (time >= next[0]! && air.length < BUBBLES.most) {
      arrives(state.coming[born % MANY]!.x);
      next[0] = time + (air.length < BUBBLES.few ? BUBBLES.soon : state.life / BUBBLES.most);
    }
    return { ...state, time, air, asks, born, next };
  },
  touch: (state, { pop }) => {
    const bubble = state.air.find((one) => one.id === pop);
    if (!bubble) return state;
    const air = state.air.filter((one) => one !== bubble);
    const next = state.fixed
      ? state.next.map((at, place) => (place === bubble.x ? state.time + BUBBLES.pause : at))
      : state.next;
    return {
      ...state,
      air,
      next,
      popped: state.popped + (bubble.cold ? 0 : 1),
      sneezed: state.sneezed + (bubble.cold ? 1 : 0),
      last: { bubble, at: state.time },
    };
  },
  share: ({ popped, steps }) => Math.min(1, popped / steps),
  score: ({ popped, sneezed, steps }) =>
    Math.min(1, Math.max(0, Math.min(1, popped / steps) - sneezed * BUBBLES.sneeze)),
  finished: ({ popped, steps, time, seconds }) => popped >= steps || time >= seconds,
};
