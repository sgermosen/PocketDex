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

/** The phone of somebody who needs large letters. The game answers as on a phone: whatever may grow only so far grows only so far. */
export async function largeLetters(game: Game, times = 1.3): Promise<void> {
  await game.do((g, letters) => g.letters(letters), times);
  await game.settled();
}
