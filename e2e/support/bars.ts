/** Real phones have a bar at both ends. A browser has none, so a page is up to a hundred points higher there than in a hand. */
import { front } from './everybody.ts';
import type { Game } from './game.ts';
import { expect } from './game.ts';

/** Width and height, and what the clock and the camera take at the top and the line for the thumb or three buttons at the bottom. */
const PHONES = [
  [320, 568, 0, 0],
  [360, 640, 24, 48],
  [360, 740, 24, 24],
  [360, 780, 28, 48],
  [390, 844, 47, 34],
  [390, 844, 0, 0],
] as const;

/**
 * What can be touched on this page and is cut off on one of these phones, as long as nobody pulls: "pairing-login on 360 x 740".
 * A list or a long text may go on below the edge. Another way in may not, because nobody would look for it there.
 * words = what has to be read there as well, as a selector: the answer of a camera, for example.
 */
export async function belowTheEdge(game: Game, words?: string): Promise<string[]> {
  if (words) await expect(front(game).locator(words).first(), 'what is not there would never be missed').toBeVisible();
  const phone = await game.page.context().newCDPSession(game.page);
  const found: string[] = [];
  for (const [width, height, top, bottom] of PHONES) {
    await game.page.setViewportSize({ width, height });
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } });
    await game.settled(350);
    const cut = await front(game).evaluate(
      (root, looked) =>
        new Promise<string[]>((done) => {
          const nameOf = (one: Element): string =>
            one.getAttribute('data-testid') ?? one.getAttribute('aria-label') ?? one.textContent ?? '';
          const watch = new IntersectionObserver((all) => {
            watch.disconnect();
            done(all.filter((one) => one.intersectionRatio < 0.99).map((one) => nameOf(one.target)));
          });
          for (const one of root.querySelectorAll(looked))
            if (!one.closest('[aria-hidden=true]') && one.checkVisibility({ opacityProperty: true }))
              watch.observe(one);
        }),
      ['[role=button],[role=switch],[role=checkbox],[role=radio],input', ...(words ? [words] : [])].join(),
    );
    found.push(...cut.map((name) => `${name} on ${width} x ${height}`));
  }
  return found;
}
