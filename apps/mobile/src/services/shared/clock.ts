/**
 * The time of the game. Families whose phone has a wrong clock play by the time of the server, and the phone remembers the
 * difference: started again without a network it could not know it any more. Then a whole walk would seem to have happened in one
 * moment, and the server believes nobody who has met twenty Brumigos at once.
 */
import type { ClockService, LocalStorage, SecureStorage } from '../../contracts/services.ts';
import { SECURE } from './keys.ts';

const KEY = 'clock.wrongBy';

export function createClock(
  phone: ClockService,
  local: Pick<LocalStorage, 'get' | 'set'>,
  secure: Pick<SecureStorage, 'get'>,
): { clock: ClockService; correctClock(ms: number): void } {
  let wrongBy = 0;
  let fresh = false;
  void Promise.all([secure.get(SECURE.session), local.get<number>(KEY)])
    .then(([session, ms]) => {
      // a guest never hears from the server: whoever has signed out plays by the clock of the phone again
      if (session && !fresh && typeof ms === 'number') wrongBy = ms;
    })
    .catch(() => undefined);
  return {
    clock: { now: () => phone.now() + wrongBy, tz: phone.tz },
    correctClock(ms) {
      wrongBy += ms;
      fresh = true;
      local.set(KEY, wrongBy).catch(() => undefined);
    },
  };
}
