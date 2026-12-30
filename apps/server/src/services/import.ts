/**
 * Takes over what somebody has played before there was an account: once per player, and only into a player who has not
 * played yet. The save was written by a phone that nobody checked, so adoptGuest() in the rules keeps only what can
 * exist and cuts everything to BALANCE.guestLimits.
 */
import type { GameContent, ImportRequest, PlayerResponse, PlayerState } from '@game/core';
import { adoptGuest, BALANCE, DAY, FREE_RIDE_FLAG, refitWalks, SCHEMA_VERSION } from '@game/core';
import { z } from 'zod';
import { refuse } from '../http/errors.ts';
import type { Base } from './base.ts';
import type { FamilyNews } from './family-news.ts';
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
  private readonly familyNews: FamilyNews;

  constructor(base: Base, players: Players, live: LiveStore, familyNews: FamilyNews) {
    this.base = base;
    this.players = players;
    this.live = live;
    this.familyNews = familyNews;
  }

  run(session: PlayerSession, { state: save }: ImportRequest): Promise<PlayerResponse> {
    if (!save.guest) throw refuse('importRefused', 'Only a save without an account can be taken over');
    // not a no for ever: the phone keeps its game and brings it again when this server has been updated as well
    if (save.schema > SCHEMA_VERSION)
      throw refuse('busy', 'This save was written by a newer version of the app', { retryAfter: 60 });
    const { db, clock } = this.base;
    return db.tx(async (t) => {
      const row = await this.players.lockOne(t, session.playerId);
      if (row.importedAt !== null) throw refuse('alreadyImported');
      if (hasPlayed(row.state)) throw refuse('importRefused', 'This player has already started to play');
      const now = Math.max(clock.now(), row.guard.at);
      const [quest] = await t.query(
        "SELECT 1 FROM players WHERE family_id = $1 AND state #> '{quests,family,0}' IS NOT NULL LIMIT 1",
        [row.familyId],
      );
      const { quests: before } = row.state;
      const { content } = this.live;
      const next = adopt(save, row, withPresents(row.state, adoptGuest(save, row.id, content, now), content));
      // the grown-up has said how old this child is, and the guest may have tapped something else
      if (next.profile.ageBand !== save.profile?.ageBand) refitWalks(content, next);
      row.booking.replace(row.state, next, 'import');
      row.days.record(row.state, next, []);
      row.state = next;
      row.changed = true;
      if (quest) this.leaveOwnJar(row, before);
      await this.players.refreshSeeds(t, row);
      row.liveVersion = this.live.version;
      await this.players.save(t, row);
      await t.query('UPDATE players SET imported_at = $2 WHERE id = $1', [row.id, now]);
      t.afterCommit(() => this.familyNews.look(row.familyId));
      const excess = tooMuch(save);
      if (excess) await signal(t, row.id, 'save', excess, now);
      return this.players.view(row);
    });
  }

  /**
   * The family quest belongs to the family. Whoever arrives later joins the one that is running, a moment after this
   * (family-news.ts), and the own one stays behind: with a higher number it would push the others out of theirs. A jar
   * that was full and that nobody has opened yet is handed over, as the rules do it for everybody who goes on.
   */
  private leaveOwnJar(row: PlayerRow, { family, familyNumber, familyWeek }: PlayerState['quests']): void {
    const own = row.state.quests;
    this.players.give(row, { type: 'sys.family', number: own.familyNumber + 1, week: own.familyWeek, others: 0 });
    row.state = { ...row.state, quests: { ...row.state.quests, family, familyNumber, familyWeek } };
  }
}

const hasPlayed = (s: PlayerState): boolean => s.stats.meters > 0 || Object.keys(s.creatures).length > 0;

/**
 * Nobody has played here yet, so whatever is there was bought or given, and it stays: a grown-up can buy for a child that
 * has no phone yet. Only the free ride of the week does not, because the guest has had its own.
 */
function withPresents(old: PlayerState, taken: PlayerState, content: GameContent): PlayerState {
  const bag = { ...taken.bag };
  for (const [id, qty] of Object.entries(old.bag)) {
    const free = old.flags[FREE_RIDE_FLAG] && content.itemById.get(id)?.effect.type === 'ride' ? 1 : 0;
    if (qty > free) bag[id] = (bag[id] ?? 0) + qty - free;
  }
  const owned = [...new Set([...taken.wardrobe.owned, ...old.wardrobe.owned])];
  return { ...taken, bag, passDays: old.passDays, wardrobe: { ...taken.wardrobe, owned } };
}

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
