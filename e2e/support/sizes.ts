/** A phone that lays everything out as always, and never says how large anything became. An Android phone loses single reports, this one loses all of them. */
import type { Game } from './game.ts';

/**
 * From now on, and also when the app is opened again: no `onLayout` and no `onContentSizeChange` ever comes.
 * The toys of the app itself are meant, not what a browser uses inside (a canvas asks in its own way, and on a phone it is another one).
 */
export async function loseSizes(game: Game): Promise<void> {
  const lose = (): void => {
    const observe = ResizeObserver.prototype.observe;
    ResizeObserver.prototype.observe = function (this: ResizeObserver, one: Element, options?: ResizeObserverOptions) {
      if (!('__reactLayoutHandler' in one)) observe.call(this, one, options);
    };
  };
  await game.page.addInitScript(lose);
  await game.page.evaluate(lose);
}

/**
 * The other half of the same race: every view tells only the size with which it came, and it tells it late. By then it has long been another
 * one, and the report of that is lost.
 */
export async function tellOldSizes(game: Game): Promise<void> {
  const old = (): void => {
    const observe = ResizeObserver.prototype.observe;
    ResizeObserver.prototype.observe = function (this: ResizeObserver, one: Element, options?: ResizeObserverOptions) {
      if (!('__reactLayoutHandler' in one)) return observe.call(this, one, options);
      const view = one as HTMLElement & { __reactLayoutHandler?: (event: unknown) => void };
      const layout = { x: 0, y: 0, width: view.offsetWidth, height: view.offsetHeight };
      setTimeout(() => {
        if (view.isConnected) view.__reactLayoutHandler?.({ nativeEvent: { layout } });
      }, 400);
    };
  };
  await game.page.addInitScript(old);
  await game.page.evaluate(old);
}

/** The next phones all throw the same dice: the same invented name, the same quests. Without it two of them could never be laid side by side. */
export async function sameDice(game: Game): Promise<void> {
  await game.page.addInitScript(() => {
    const dice = (seed: number) => (): number => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    };
    // two of them: how often something that only moves has asked must not change the name of the player
    Math.random = dice(1);
    const next = dice(2);
    crypto.getRandomValues = (<T extends ArrayBufferView>(into: T): T => {
      const bytes = new Uint8Array(into.buffer, into.byteOffset, into.byteLength);
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(next() * 256);
      return into;
    }) as typeof crypto.getRandomValues;
    crypto.randomUUID = () => {
      const hex = Array.from({ length: 32 }, () => Math.floor(next() * 16).toString(16)).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
    };
  });
}

/** One thing on the screen: what it is, where it lies, and how large it is. */
export interface Thing {
  name: string;
  at: readonly [x: number, y: number, width: number, height: number];
}
/** Everything that can be seen right now, in whole points. What is transparent, hidden or outside of the glass does not count. */
export const thingsOn = (game: Game): Promise<Thing[]> =>
  game.page.evaluate(() => {
    const things: Thing[] = [];
    const go = (one: Element, mark: string): void => {
      const style = getComputedStyle(one);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.05) return;
      const own = one.getAttribute('data-testid') ?? one.getAttribute('aria-label')?.slice(0, 40) ?? '';
      const where = own || mark;
      const { x, y, width, height } = one.getBoundingClientRect();
      const words = [...one.childNodes]
        .filter((child) => child.nodeType === Node.TEXT_NODE)
        .map((child) => child.nodeValue?.trim() ?? '')
        .join(' ')
        .trim();
      const kind = ['svg', 'img', 'canvas', 'input'].includes(one.localName) ? one.localName : words ? 'words' : 'box';
      const seen = width >= 1 && height >= 1 && x < innerWidth && y < innerHeight && x + width > 0 && y + height > 0;
      const painted = style.backgroundColor !== 'rgba(0, 0, 0, 0)' || style.backgroundImage !== 'none';
      if (seen && (kind !== 'box' || own || painted || style.borderTopWidth !== '0px'))
        things.push({
          name: [kind, where, words.slice(0, 40)].filter(Boolean).join(' · '),
          at: [Math.round(x), Math.round(y), Math.round(width), Math.round(height)],
        });
      // the hand and its ring move and fade for ever. Where they point has to be right, and the sentence below them
      const glove = own === 'glove';
      if (glove) things.push({ name: 'glove', at: [Math.round(x), Math.round(y), 0, 0] });
      // what is drawn inside of a picture belongs to the picture
      if (one.localName !== 'svg') for (const child of [...one.children].slice(glove ? 2 : 0)) go(child, where);
    };
    go(document.body, '');
    return things;
  });

/** Two whole numbers for the same half point may lie this far apart, and a letter is never exactly as wide as the last time. */
const NEAR = 2;
/** What is only on one of the two phones, or lies somewhere else there. Every line begins with the phone that has it. */
export function unlike(
  told: readonly Thing[],
  untold: readonly Thing[],
  moves?: { what: RegExp; by: number },
): string[] {
  const left = [...untold];
  const near = (name: string): number => (moves?.what.test(name) ? moves.by : NEAR);
  const missing = told.filter(({ name, at }) => {
    const found = left.findIndex(
      (one) => one.name === name && one.at.every((value, i) => Math.abs(value - at[i]!) <= near(name)),
    );
    if (found >= 0) left.splice(found, 1);
    return found < 0;
  });
  const line =
    (who: string) =>
    ({ name, at: [x, y, width, height] }: Thing): string =>
      `${who}: ${name} (${width} x ${height} at ${x}, ${y})`;
  return [...missing.map(line('told')), ...left.map(line('untold'))];
}
