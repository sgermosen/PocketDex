/** For whoever plays by ear: what the app reads aloud, because a computer without a screen has no voice of its own, and a finger that cannot see. */
import type { Locator } from '@playwright/test';
import type { Game } from './game.ts';

/** Call it before `game.open()`. The result tells everything that was said since then, null = silence. */
export async function listen({ page }: Game): Promise<() => Promise<Array<string | null>>> {
  await page.addInitScript(() => {
    const spoken: Array<string | null> = [];
    Object.assign(globalThis, { spoken });
    speechSynthesis.speak = ({ text }) => void spoken.push(text);
    speechSynthesis.cancel = () => void spoken.push(null);
  });
  return () => page.evaluate(() => (globalThis as unknown as { spoken: Array<string | null> }).spoken);
}

/** What the reader of a phone tells by itself as soon as it changes (`ui/text/live.ts`). A browser marks the place and says nothing. */
export const news = ({ page }: Game, words: string | RegExp): Locator =>
  page.locator('[aria-live=polite], [aria-live=assertive]').filter({ hasText: words });

interface Fibre {
  alternate: Fibre | null;
  return: Fibre | null;
  memoizedProps: { onAccessibilityAction?(event: object): void } | null;
}
/** The double tap of a screen reader on something that only listens to gestures (`ui/double-tap.ts`). A browser has none: this asks React what the app would do. */
export const doubleTap = (thing: Locator): Promise<void> =>
  thing.first().evaluate((element) => {
    const kept = (start: string): unknown => {
      const key = Object.keys(element).find((name) => name.startsWith(start));
      return (element as unknown as Record<string, unknown>)[key ?? ''];
    };
    const first = kept('__reactFiber$') as Fibre;
    // React has two versions of everything, and the newest properties say which one counts
    let at: Fibre | null = first.alternate?.memoizedProps === kept('__reactProps$') ? first.alternate : first;
    while (at && !at.memoizedProps?.onAccessibilityAction) at = at.return;
    if (!at) throw new Error('A screen reader can do nothing with this');
    at.memoizedProps!.onAccessibilityAction!({ nativeEvent: { actionName: 'activate' } });
  });
