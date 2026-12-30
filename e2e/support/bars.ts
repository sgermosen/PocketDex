/** Real phones have a bar at both ends. A browser has none, so a page is up to a hundred points higher there than in a hand. */
import { front } from './everybody.ts';
import type { Game } from './game.ts';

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
 */
export async function belowTheEdge(game: Game): Promise<string[]> {
  const phone = await game.page.context().newCDPSession(game.page);
  const found: string[] = [];
  for (const [width, height, top, bottom] of PHONES) {
    await game.page.setViewportSize({ width, height });
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } });
    await game.settled(350);
    const cut = await front(game).evaluate(
      (root) =>
        new Promise<string[]>((done) => {
          const nameOf = (one: Element): string =>
            one.getAttribute('data-testid') ?? one.getAttribute('aria-label') ?? one.textContent ?? '';
          const watch = new IntersectionObserver((all) => {
            watch.disconnect();
            done(all.filter((one) => one.intersectionRatio < 0.99).map((one) => nameOf(one.target)));
          });
          for (const one of root.querySelectorAll('[role=button],[role=switch],[role=checkbox],[role=radio],input'))
            if (!one.closest('[aria-hidden=true]') && one.checkVisibility({ opacityProperty: true }))
              watch.observe(one);
        }),
    );
    found.push(...cut.map((name) => `${name} on ${width} x ${height}`));
  }
  return found;
}
