/** Listens to what the app reads aloud. A computer without a screen has no voice of its own. */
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
