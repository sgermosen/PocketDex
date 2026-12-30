/** The soothing games, played by somebody who knows only what a screen reader says about them, on a phone that is slow. */
import type { Vec2 } from '@game/core';
import type { TextKey } from '@game/i18n';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { LULLABY } from '../../apps/mobile/src/games/numbers.ts';
import type { Player } from './player.ts';
import type { Thing } from './reading.ts';
import { canBeMet, find, middle } from './reading.ts';

export interface Gesture {
  ms: number;
  line: Vec2[];
}
/** patience = 1 the first time, then 2, 4, 8: a phone counts at most a tenth of a second for each picture that it draws. */
type Hand = (toy: Pick<Thing, 'at'>, density: number, patience: number) => Gesture;

/** One more than a child needs. */
const SWINGS = 8;
const SWING_MS = 2_000;
/** From side to side, and never too fast. A swing that is too slow does not exist. */
const rock: Hand = (toy, density, patience) => {
  const { x, y } = middle(toy);
  const far = LULLABY.way * 0.6 * density;
  return {
    ms: SWINGS * SWING_MS * patience,
    line: Array.from({ length: SWINGS + 1 }, (_, i) => ({ x: x + (i % 2 ? far : -far), y })),
  };
};
const RUBS = 24;
const rub: Hand = (toy, density, patience) => {
  const { x, y } = middle(toy);
  const line = Array.from({ length: RUBS }, (_, i) => ({ x: x + (i % 2 ? 44 : -44) * density, y: y + (i % 3) * 6 }));
  return { ms: 8_000 * patience, line };
};
const rest: Hand = (toy, _density, patience) => ({ ms: 5_000 * patience, line: [middle(toy)] });
const tap: Hand = (toy) => ({ ms: 70, line: [middle(toy)] });

const TOYS = [
  ['games.lullaby.cradle', rock],
  ['games.warm-heart.heart', rub],
  ['games.statue.hand', rest],
  ['games.big-breaths.pad', rest],
  ['games.tippy-tap.feet', tap],
  ['games.tickle-bubbles.laughs', tap],
] as const satisfies readonly (readonly [says: TextKey, hand: Hand])[];
const words = LANGUAGES.map(({ id }) => createTranslator(id));

const between = (one: Vec2, other: Vec2): number => Math.hypot(one.x - other.x, one.y - other.y);

/** The toy that lies there, and what to do with it. undefined = lanterns, a dance: whoever plays them has to watch, and we see one picture in ten. */
export function toyOn(things: readonly Thing[]): { thing: Thing; hand: Hand } | undefined {
  // for a screen reader one button in the middle stands for all bubbles, but a finger has to meet one. The one far from every edge stays the longest
  const glass = find(things, 'game-glass');
  if (glass) {
    const far = (one: Thing): number => between(middle(one), middle(glass));
    const [bubble] = things.filter((one) => one.id === 'bubble' && canBeMet(one)).sort((a, b) => far(a) - far(b));
    if (bubble) return { thing: bubble, hand: tap };
  }
  for (const [says, hand] of TOYS) {
    const thing = things.findLast(({ label }) => label && words.some((t) => t(says) === label));
    if (thing) return { thing, hand };
  }
  return undefined;
}

/** So often it tries, and for this part of the patience, then "That is enough" is right: a game that nobody can play lets everybody go on, too. */
const ROUNDS = 4;
const TRIES = 0.35;
/** No game lasts longer than so many times the patience. */
const LONGEST = 3;

/** Plays until the game is gone. */
export async function soothe(player: Player): Promise<void> {
  const { density, busy, patience } = player.phone;
  const start = Date.now();
  const lasts = (): number => (Date.now() - start) / patience;
  for (let round = 0; lasts() < LONGEST; round++) {
    const things = await player.things();
    const glass = find(things, 'game-glass');
    if (!glass) return;
    if (round === 0) player.say(`  · in a game ${busy()}`);
    const enough = find(things, 'game-enough');
    const toy = toyOn(things);
    if (enough && (!toy || (round >= ROUNDS && lasts() > TRIES))) await player.touch(enough);
    else if (toy) {
      const { ms, line } = toy.hand(toy.thing, density, 2 ** Math.min(3, round));
      await player.hand.draw(ms, line);
    } else await player.touch(glass);
  }
  player.stuck('the game has no end');
}
