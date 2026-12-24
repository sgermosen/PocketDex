/**
 * Takes over what somebody has played before there was an account: once per player, and only into a player who has not
 * played yet. The save was written by a phone that nobody checked, so adoptGuest() in the rules keeps only what can
 * exist and cuts everything to BALANCE.guestLimits.
 */
import type { ImportRequest, PlayerResponse, PlayerState } from '@game/core';
import { adoptGuest, BALANCE, DAY, SCHEMA_VERSION } from '@game/core';
import { z } from 'zod';
import { refuse } from '../http/errors.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';
import { signal } from './signals.ts';

const LIMIT = BALANCE.guestLimits;

/** The rules read the rest field by field and ignore what they do not know. */
export const importSchema = z.strictObject({
  state: z.looseObject({ schema: z.number().int().min(1), guest: z.boolean(), id: z.string().max(100) }),
}) as unknown as z.ZodType<ImportRequest>;

export class GuestImport {
  private readonly base: Base;
  private readonly players: Players;
  private readonly live: LiveStore;

  constructor(base: Base, players: Players, live: LiveStore) {
    this.base = base;
    this.players = players;
    this.live = live;
  }

  run(session: PlayerSession, { state: save }: ImportRequest): Promise<PlayerResponse> {
    if (!save.guest) throw refuse('importRefused', 'Only a save without an account can be taken over');
    if (save.schema > SCHEMA_VERSION)
      throw refuse('importRefused', 'This save was written by a newer version of the app');
    const { db, clock } = this.base;
    return db.tx(async (t) => {
      const row = await this.players.lockOne(t, session.playerId);
      if (row.importedAt !== null) throw refuse('alreadyImported');
      if (hasPlayed(row.state)) throw refuse('importRefused', 'This player has already started to play');
      const now = Math.max(clock.now(), row.guard.at);
      const next = adopt(save, row, adoptGuest(save, row.id, this.live.content, now));
      row.booking.replace(row.state, next, 'import');
      row.state = next;
      row.changed = true;
      await this.players.refreshSeeds(t, row, now);
      row.liveVersion = this.live.version;
      await this.players.save(t, row);
      await t.query('UPDATE players SET imported_at = $2 WHERE id = $1', [row.id, now]);
      const excess = tooMuch(save);
      if (excess) await signal(t, row.id, 'save', excess, now);
      return this.players.view(row);
    });
  }
}

const hasPlayed = (s: PlayerState): boolean => s.stats.meters > 0 || Object.keys(s.creatures).length > 0;

/** What the account already knows better than the phone: who this is, and what the grown-up has decided. */
function adopt(save: PlayerState, { state: old, role }: PlayerRow, taken: PlayerState): PlayerState {
  const { purchases, monthlyCapCents } = old.safety;
  // a grown-up brings the own settings along; those of a child come from the parent area of the account
  const safety = role === 'adult' ? { ...taken.safety, purchases, monthlyCapCents } : old.safety;
  const { limits, trust } = BALANCE;
  const { day } = taken;
  return {
    ...taken,
    guest: false,
    seeds: old.seeds,
    createdAt: Math.min(old.createdAt, taken.createdAt),
    profile: {
      ...old.profile,
      helper: save.profile?.ageBand === old.profile.ageBand ? taken.profile.helper : old.profile.helper,
    },
    safety,
    // the family quest belongs to the family: whoever arrives later joins the one that is running
    quests: old.quests.family.length
      ? {
          ...taken.quests,
          family: old.quests.family,
          familyNumber: old.quests.familyNumber,
          familyWeek: old.quests.familyWeek,
        }
      : taken.quests,
    // these numbers go into the family report and the metrics, so they have to be possible
    day: {
      ...day,
      meters: Math.min(day.meters, limits.metersPerDay),
      activeMs: Math.min(day.activeMs, DAY),
      purified: Math.min(day.purified, trust.purifiedPerDay),
      talks: Math.min(day.talks, trust.purifiedPerDay),
      outings: Math.min(day.outings, trust.purifiedPerDay),
    },
  };
}

/** More than anybody can have in an honest save. It was cut off; the risk score remembers it. */
function tooMuch(save: PlayerState): string | null {
  const over = (value: unknown, limit: number): boolean => typeof value === 'number' && value > limit;
  if (over(save.level, LIMIT.level)) return 'level of the save';
  if (over(save.wallet?.buttons, LIMIT.buttons) || over(save.wallet?.thread, LIMIT.thread)) return 'coins of the save';
  if (Object.keys(save.creatures ?? {}).length > LIMIT.creatures) return 'creatures of the save';
  if (Object.values(save.bag ?? {}).some((n) => over(n, LIMIT.itemEach * 5))) return 'items of the save';
  return null;
}
