/**
 * The time of the game. Families whose phone has a wrong clock play by the time of the server, and the phone remembers the
 * difference: started again without a network it could not know it any more. Then a whole walk would seem to have happened in one
 * moment, and the server believes nobody who has met twenty Brumigos at once.
 *
 * After an empty battery a clock may stand days behind what a family has played already. Then the time goes on from there. That is
 * earlier than the truth, but never earlier than what the server has heard, so it can follow the whole walk. Moving the walk
 * afterwards does not work: whoever waits on the map belongs to one half hour, and whoever comes along to one day.
 */
import { BALANCE } from '@game/core';
import type { ClockService, LocalStorage, SecureStorage } from '../../contracts/services.ts';
import { SECURE } from './keys.ts';

const WRONG_BY = 'clock.wrongBy';
const BEHIND = 'clock.behind';
/** Every clock is put back by a moment now and then, and the server does not mind so much. */
const A_MOMENT = BALANCE.trust.toleranceMs;

export interface GameClock {
  clock: ClockService;
  /** The server knows better what time it is. */
  correctClock(ms: number): void;
  /** Something has happened in the game at this time, so it cannot be earlier now. 0 = nobody knows. */
  notBefore(time: number): void;
}

export function createClock(
  phone: ClockService,
  local: Pick<LocalStorage, 'get' | 'set'>,
  secure: Pick<SecureStorage, 'get'>,
): GameClock {
  let wrongBy = 0;
  /** So much is added while the clock stands before the last thing that has happened. Whoever puts it right ends that. */
  let behind = 0;
  let latest = 0;
  let heard = false;
  let ready = false;
  void Promise.all([secure.get(SECURE.session), local.get<number>(WRONG_BY), local.get<number>(BEHIND)])
    .then(([session, ms, fell]) => {
      // a guest never hears from the server: whoever has signed out plays by the clock of the phone again
      if (!session || heard) return;
      if (typeof ms === 'number') wrongBy = ms;
      if (typeof fell === 'number') behind = fell;
    })
    .catch(() => undefined)
    .finally(() => {
      ready = true;
    });

  function fallBehind(ms: number): void {
    if (ms === behind) return;
    behind = ms;
    if (ready) local.set(BEHIND, ms).catch(() => undefined);
  }
  function now(): number {
    const time = phone.now() + wrongBy;
    if (latest && time >= latest) fallBehind(0);
    else if (time + behind < latest - A_MOMENT) fallBehind(latest - time);
    return time + behind;
  }
  return {
    clock: { now, tz: phone.tz },
    correctClock(ms) {
      wrongBy += behind + ms;
      heard = true;
      latest = 0;
      local.set(WRONG_BY, wrongBy).catch(() => undefined);
      behind = 0;
      local.set(BEHIND, 0).catch(() => undefined);
    },
    notBefore(time) {
      latest = time;
    },
  };
}
