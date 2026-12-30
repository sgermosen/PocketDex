/**
 * The time of the game. Families whose phone has a wrong clock play by the time of the server, and the phone remembers the
 * difference: started again without a network it could not know it any more. Then a whole walk would seem to have happened in one
 * moment, and the server believes nobody who has met twenty Brumigos at once.
 *
 * After an empty battery a clock may stand days behind what a family has played already. Then the time goes on from there. That is
 * earlier than the truth, but never earlier than what the server has heard, so it can follow the whole walk.
 *
 * So whenever two times are possible, the earlier one counts, as long as nothing has happened after it. A game that is a little late
 * loses nothing. One that runs ahead has to be moved back at home (CommandQueue.noLaterThan), and what belongs to a day that has not
 * come yet, such as its presents, does not come along.
 */
import { BALANCE, DAY, MINUTE } from '@game/core';
import type { ClockService, LocalStorage, SecureStorage } from '../../contracts/services.ts';
import { SECURE } from './keys.ts';

const WRONG_BY = 'clock.wrongBy';
const BEHIND = 'clock.behind';
const AHEAD_BY = 'clock.aheadBy';
/** Every clock is put back by a moment now and then, and the server does not mind twice as much. Nobody sets a clock to the second either. */
const A_MOMENT = BALANCE.trust.toleranceMs / 2;
/** So long somebody looks for the clock in the settings of the phone, while the game waits. */
const IN_THE_SETTINGS = 10 * MINUTE;

export interface Ahead {
  /** 0 = whatever has happened has a time that is over. */
  ms: number;
  /**
   * False when somebody has put the clock back by hand before the server was heard: then nobody knows how long the game was closed,
   * and the clock was ahead by this much at least.
   */
  isSure: boolean;
}

export interface GameClock {
  clock: ClockService;
  /** The server knows better what time it is. */
  correctClock(ms: number): void;
  /**
   * Something has happened in the game at this time, so it cannot be earlier now. 0 = nobody knows. atLeast: so late it is in any case, by
   * what the server knows and by the time that it took to play since. It counts when the clock was ahead and `time` has not come yet.
   */
  notBefore(time: number, atLeast?: number): void;
  /** So much the server has put the time back since something happened last. */
  aheadBy(): Ahead;
}

export function createClock(
  phone: ClockService,
  local: Pick<LocalStorage, 'get' | 'set'>,
  secure: Pick<SecureStorage, 'get'>,
): GameClock {
  let wrongBy = 0;
  /** So much is added while the clock stands before the last thing that has happened. Whoever puts it right ends that. */
  let behind = 0;
  /** The server has put the time back by so much, and nothing has happened since: what is saved may have a time that has not come yet. */
  let aheadBy = 0;
  let isSure = true;
  let latest = 0;
  let surely = 0;
  /** What the clock of the phone said when somebody looked last. */
  let said = phone.now();
  let heard = false;
  let ready = false;
  void Promise.all([
    secure.get(SECURE.session),
    local.get<number>(WRONG_BY),
    local.get<number>(BEHIND),
    local.get<Ahead>(AHEAD_BY),
  ])
    .then(([session, ms, fell, ahead]) => {
      // a guest never hears from the server: whoever has signed out plays by the clock of the phone again
      if (!session || heard) return;
      if (typeof ms === 'number') wrongBy = ms;
      if (typeof fell === 'number') behind = fell;
      if (ahead) ({ ms: aheadBy, isSure } = ahead);
      // it was believed before anybody knew by how much the clock was ahead
      const time = latest;
      latest = 0;
      if (time) notBefore(time, surely);
    })
    .catch(() => undefined)
    .finally(() => {
      ready = true;
    });

  const keep = (key: string, value: number | Ahead): void => void local.set(key, value).catch(() => undefined);
  function fallBehind(ms: number): void {
    if (ms === behind) return;
    behind = ms;
    if (ready) keep(BEHIND, ms);
  }
  /**
   * Somebody has put a clock right that was behind, and this phone still adds what was missing: the game would run ahead. In front of our eyes
   * the clock has jumped by just that much. After a new start only a difference of days tells, because a few hours may have passed as well.
   */
  function isRightAgain(says: number): boolean {
    if (!latest || wrongBy <= 0 || says < latest - A_MOMENT) return false;
    const jump = says - said - wrongBy;
    return wrongBy >= DAY || (jump > -A_MOMENT && jump < IN_THE_SETTINGS);
  }
  function now(): number {
    const says = phone.now();
    if (isRightAgain(says)) {
      wrongBy = 0;
      keep(WRONG_BY, 0);
    }
    said = says;
    const time = says + wrongBy;
    if (latest && time >= latest - A_MOMENT) fallBehind(0);
    else if (time + behind < latest - A_MOMENT) fallBehind(latest - time);
    return time + behind;
  }
  function notBefore(time: number, atLeast = 0): void {
    surely = atLeast;
    const isFromTheFuture = aheadBy > 0 && time > now() + A_MOMENT;
    if (isFromTheFuture) {
      latest = Math.max(latest, atLeast);
      // what was known about the clock would mean a time that is over: somebody has put it right while the game was closed
      const says = phone.now();
      if (says + wrongBy >= latest - A_MOMENT || says < latest - A_MOMENT) return;
      wrongBy = 0;
      keep(WRONG_BY, 0);
      return;
    }
    latest = time && Math.max(latest, time);
    if (!aheadBy) return;
    aheadBy = 0;
    isSure = true;
    keep(AHEAD_BY, { ms: 0, isSure });
  }
  return {
    clock: { now, tz: phone.tz },
    correctClock(ms) {
      const wasTurnedBack = behind > 0;
      wrongBy += behind + ms;
      heard = true;
      // whatever somebody does with the clock now, it cannot be earlier than this
      latest = phone.now() + wrongBy;
      keep(WRONG_BY, wrongBy);
      behind = 0;
      keep(BEHIND, 0);
      const ahead = Math.max(0, aheadBy - ms);
      if (ahead === aheadBy) return;
      aheadBy = ahead;
      isSure = !ahead || (isSure && !wasTurnedBack);
      keep(AHEAD_BY, { ms: ahead, isSure });
    },
    notBefore,
    aheadBy: () => ({ ms: aheadBy, isSure }),
  };
}
