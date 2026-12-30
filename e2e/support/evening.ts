/** A globe over which the sun goes down at a known hour, and eyes that need large letters. */
import type { Game } from './game.ts';

/**
 * The globe lies where noon is at twelve on this phone, whatever time zone it has chosen: there the sun of 18 January 2027 goes down
 * a minute after five in the afternoon.
 */
export async function winterEvening(game: Game, at = '2027-01-18T16:35'): Promise<void> {
  await game.open({ age: 'kid', at });
  await game.do(async (g) => {
    g.parent(true);
    const center = { lat: 40.4, lng: g.services.clock.tz() / 4 };
    await g.stores.device.getState().placeGlobe({ center, radiusM: 1000, salt: 'A'.repeat(22) });
    g.parent(false);
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
  });
}

/** Browsers do not know the letter size of a phone, so everything that is written now is made larger by hand. */
export const largeLetters = (game: Game, times = 1.3): Promise<void> =>
  game.page.evaluate((scale) => {
    const written = [...document.querySelectorAll<HTMLElement>('div, span')].filter((one) =>
      [...one.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim()),
    );
    const sizes = written.map((one) => {
      const { fontSize, lineHeight } = getComputedStyle(one);
      return [Number.parseFloat(fontSize), Number.parseFloat(lineHeight)] as const;
    });
    written.forEach((one, i) => {
      one.style.fontSize = `${sizes[i]![0] * scale}px`;
      one.style.lineHeight = `${sizes[i]![1] * scale}px`;
    });
  }, times);
