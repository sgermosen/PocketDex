/**
 * The physics of play: what the server believes about time. The rules in @game/core decide what a command does; this
 * file decides whether a phone can have done it. Honest families never notice it. Numbers: BALANCE.trust.
 */
import type { GameErrorCode, PlayerState, QueuedCommand } from '@game/core';
import { BALANCE, dayKey, MINUTE } from '@game/core';
import type { ClientCommand } from './command-schema.ts';
import type { SignalRule } from './signals.ts';

/** Kept per player between requests. */
export interface Guard {
  /** Time of the last command. The clock of a player never runs backwards. */
  at: number;
  /** Minutes to add to UTC, from the last command. */
  tz: number;
  /** Time that has passed and was not yet claimed, for walking and for playing. May be a little below zero. */
  walkMs: number;
  activeMs: number;
  /** Encounters that may start now. */
  meets: number;
  /** Counters of this local day. */
  day: string;
  commands: number;
  wells: number;
  /** When the present talk with the phones began, and the time of the last command before it. See playedBefore(). */
  since: number;
  heard: number;
}

const TRUST = BALANCE.trust;

export const newGuard = (now: number, tz = 0): Guard => ({
  at: now,
  tz,
  walkMs: 0,
  activeMs: 0,
  meets: TRUST.encounterBurst,
  day: '',
  commands: 0,
  wells: 0,
  since: now,
  heard: 0,
});

/** The local day of a player, for what other areas allow once a day. It never goes back: see admit(). */
export const dayOf = (g: Guard, now: number): string => {
  const day = dayKey({ now, tz: g.tz });
  return day > g.day ? day : g.day;
};

export type Verdict =
  /** corrected: the phone used another time, so its result may be different. */
  | { ok: true; now: number; tz: number; corrected: boolean }
  | { ok: false; error: GameErrorCode; rule?: SignalRule; detail: string };

const no = (error: GameErrorCode, detail: string, rule?: SignalRule): Verdict => ({
  ok: false,
  error,
  detail,
  ...(rule ? { rule } : {}),
});
const minutes = (ms: number): string => `${Math.round(ms / MINUTE)} minutes`;

/**
 * Could an old command be a repetition whose id is forgotten? See forgetOldCommands(). The ids of the present talk are all
 * still known, so only what is not newer than everything before it. A family that comes back after weeks without network
 * brings only new things, however old they are.
 */
function playedBefore(g: Guard, at: number, serverNow: number): boolean {
  // a player without a day has never told us anything: the clock only says when the account was made
  if (!(serverNow - g.since < TRUST.maxAgeMs)) Object.assign(g, { since: serverNow, heard: g.day ? g.at : 0 });
  return at < serverNow - TRUST.maxAgeMs && at <= g.heard;
}

/** Checks one command and keeps the books in `g`, which is changed. */
export function admit(
  g: Guard,
  state: PlayerState,
  queued: Pick<QueuedCommand, 'at' | 'tz'>,
  cmd: ClientCommand,
  serverNow: number,
): Verdict {
  if (queued.at > serverNow + TRUST.futureMs) return no('invalid', 'from the future');
  if (playedBefore(g, queued.at, serverNow)) return no('invalid', 'too old');
  const now = Math.max(queued.at, g.at);

  const passed = now - g.at;
  g.walkMs = Math.min(TRUST.pocketMs, g.walkMs + passed);
  g.activeMs = Math.min(TRUST.pocketMs, g.activeMs + passed);
  g.meets = Math.min(TRUST.encounterBurst, g.meets + passed / TRUST.encounterMs);
  g.at = now;
  g.tz = queued.tz;
  // whoever flies west comes back to yesterday, but not to new counters
  const day = dayKey({ now, tz: queued.tz });
  if (day > g.day) Object.assign(g, { day, commands: 0, wells: 0 });

  if (++g.commands > TRUST.commandsPerDay) return no('dailyCap', 'commands', 'daily');
  const refused = claim(g, state, cmd);
  return refused ?? { ok: true, now, tz: queued.tz, corrected: now !== queued.at };
}

function claim(g: Guard, state: PlayerState, cmd: ClientCommand): Verdict | null {
  switch (cmd.type) {
    case 'tick': {
      // the rules never count more than two minutes per tick
      const ms = Math.min(2 * MINUTE, Math.max(0, cmd.activeMs));
      if (ms > g.activeMs + TRUST.toleranceMs)
        return no('invalid', `${minutes(ms - g.activeMs)} of play too many`, 'time');
      g.activeMs -= ms;
      return null;
    }
    case 'walk': {
      if (cmd.ms > g.walkMs + TRUST.toleranceMs)
        return no('invalid', `${minutes(cmd.ms - g.walkMs)} of walking too many`, 'time');
      g.walkMs -= Math.max(0, cmd.ms);
      return null;
    }
    case 'purify.start':
      if (state.day.purified >= TRUST.purifiedPerDay) return no('dailyCap', 'creatures', 'daily');
      if (g.meets < 1) return no('notReady', 'encounters without a pause', 'speed');
      g.meets--;
      return null;
    case 'well.open':
      return ++g.wells > TRUST.wellsPerDay ? no('dailyCap', 'wells', 'daily') : null;
    default:
      return null;
  }
}
