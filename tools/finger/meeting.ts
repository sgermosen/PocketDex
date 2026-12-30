/** A meeting, as somebody plays it who does not know the answers: a face, a charm, a game, and the ribbon. */
import type { SealId, Vec2 } from '@game/core';
import { SEAL_PATHS } from '@game/core';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { EDGE } from '../../apps/mobile/src/meet/edge.ts';
import type { Player } from './player.ts';
import type { Thing } from './reading.ts';
import { canBeMet } from './reading.ts';

const CHARM = /^charm-(?!table)/;
const FEELING = /^feeling-(?!question)/;
/** On a walk, and in the attic. */
const GAME = /^(beat|meeting)-game$/;

const SEALS = Object.keys(SEAL_PATHS) as SealId[];
/** The pane says to a screen reader which shape it is, in the language of the app. */
export const sealIn = (label: string): SealId | undefined =>
  SEALS.find((seal) =>
    LANGUAGES.some(({ id }) => {
      const t = createTranslator(id);
      return label === t('encounter.ribbon.glass', { shape: t(`common.ribbon.${seal}`) });
    }),
  );

/** The line of light on the pane, in pixels. */
export function onGlass(seal: SealId, { at: [left, top, right] }: Pick<Thing, 'at'>, density: number): Vec2[] {
  const edge = EDGE * density;
  const size = right - left - edge * 2;
  return SEAL_PATHS[seal].map(({ x, y }) => ({ x: left + edge + x * size, y: top + edge + y * size }));
}
const RIBBON_MS = 2_600;
const RUB_MS = 3_000;
/** Longer than any meeting, also on an emulator. */
const LONGEST_MS = 8 * 60_000;

/** A finger that strokes the friend in the middle of the screen. Every soothing game likes some of it. */
function stroke({ at: [left, top, right, bottom] }: Pick<Thing, 'at'>): Vec2[] {
  const [x, y, r] = [(left + right) / 2, (top + bottom) / 2, (right - left) / 6];
  return Array.from({ length: 49 }, (_, i) => ({
    x: x + Math.cos((i / 24) * 2 * Math.PI) * r,
    y: y + Math.sin((i / 24) * 2 * Math.PI) * r,
  }));
}

/** From the Mist to the end of the ribbon. `end` = what comes then. */
export async function comfort(player: Player, end: string, density: number, pictures = true): Promise<void> {
  const seen = new Set<string>();
  /** Only the first time that something is there. */
  const look = async (name: string): Promise<void> => {
    if (!pictures || seen.has(name)) return;
    seen.add(name);
    await player.picture(name);
  };
  const touches = new Map<string, number>();
  /** What lies on the table and was touched the fewest times. */
  const next = async (kind: RegExp): Promise<void> => {
    const [one] = (await player.things())
      .filter((thing) => thing.id && kind.test(thing.id) && thing.press && !thing.off && canBeMet(thing))
      .sort((a, b) => (touches.get(a.id!) ?? 0) - (touches.get(b.id!) ?? 0));
    if (!one) return;
    touches.set(one.id!, (touches.get(one.id!) ?? 0) + 1);
    await player.touch(one);
    await player.within(2_500, end, 'game-enough');
  };
  for (const late = Date.now() + LONGEST_MS; Date.now() < late; ) {
    // whoever sees two of them at once takes the first one
    const now = await player.see(end, 'ribbon-glass', 'game-enough', GAME, CHARM, FEELING, 'encounter-on');
    const id = now.id!;
    if (id === end) return;
    if (id === 'ribbon-glass') {
      const pane = await player.still(id);
      const seal = sealIn(pane.label ?? '') ?? player.stuck(`nobody knows the shape of "${pane.label}"`);
      await look('ribbon');
      await player.hand.draw(RIBBON_MS, onGlass(seal, pane, density));
      await player.within(6_000, end);
    } else if (GAME.test(id)) {
      await look('game');
      await player.hand.draw(RUB_MS, stroke(now));
    } else if (CHARM.test(id)) {
      await look('charms');
      await next(CHARM);
    } else if (FEELING.test(id)) {
      await look('feelings');
      await next(FEELING);
    } else {
      await player.touch(now);
      await player.within(2_500, end, 'ribbon-glass', CHARM, FEELING);
    }
  }
  player.stuck('the meeting has no end');
}
