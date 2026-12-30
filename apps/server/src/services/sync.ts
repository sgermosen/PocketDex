/**
 * The phone plays first and tells the server afterwards. The server runs the same commands with the same rules on its
 * own copy, and its result counts. Everything happens in one transaction on the locked row of the player.
 */
import type { GameErrorCode, PlayerState, QueuedCommand, SyncRequest, SyncResponse } from '@game/core';
import { BALANCE } from '@game/core';
import { z } from 'zod';
import type { Queryable, Tx } from '../db/index.ts';
import type { Base } from './base.ts';
import { readCommand } from './command-schema.ts';
import type { Families } from './families.ts';
import type { FamilyNews } from './family-news.ts';
import { admit } from './guard.ts';
import type { LiveStore } from './live.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';
import type { SignalRule } from './signals.ts';
import { signal } from './signals.ts';

const TRUST = BALANCE.trust;

/** Only the envelope is checked here. A single bad command gives a bad result, not a refused request. */
export const syncSchema = z.strictObject({
  rev: z.number().int().min(0),
  commands: z
    .array(
      z.strictObject({
        id: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
        at: z.number().int().min(0).max(8_640_000_000_000_000),
        tz: z
          .number()
          .int()
          .min(-12 * 60)
          .max(14 * 60),
        cmd: z.looseObject({ type: z.string().max(40) }),
      }),
    )
    .max(TRUST.batch),
}) as unknown as z.ZodType<SyncRequest>;

type Outcome = SyncResponse['results'][number];
interface Refusal {
  error: GameErrorCode;
  rule?: SignalRule;
  detail?: string;
}

export class Sync {
  private readonly base: Base;
  private readonly players: Players;
  private readonly live: LiveStore;
  private readonly families: Families;
  private readonly familyNews: FamilyNews;

  constructor(base: Base, players: Players, live: LiveStore, families: Families, familyNews: FamilyNews) {
    this.base = base;
    this.players = players;
    this.live = live;
    this.families = families;
    this.familyNews = familyNews;
  }

  run(session: PlayerSession, request: SyncRequest): Promise<SyncResponse> {
    return this.base.db.tx(async (t) => {
      const row = await this.players.lockOne(t, session.playerId);
      const part = partOf(row.state);
      const known = await knownResults(t, row.id, request.commands);
      const signals = new Map<SignalRule, string>();
      const fresh: Outcome[] = [];
      // the phone has to take over our state when it started from another one or calculated something else
      let replace = row.changed || request.rev !== row.rev || row.liveVersion !== this.live.version;
      let actions = 0;
      const parent = session.role === 'adult';
      const confirmed =
        parent &&
        request.commands.some((queued) => queued.cmd.type === 'safety.update') &&
        (await this.families.isVerified(t, row.id));

      const results = request.commands.map((queued): Outcome => {
        const earlier = known.get(queued.id);
        if (earlier) return earlier;
        if (queued.cmd.type === 'match.finish')
          actions += Array.isArray(queued.cmd.actions) ? queued.cmd.actions.length : 0;
        const tired = actions > TRUST.matchActions;
        const { refusal, corrected } = tired
          ? { refusal: { error: 'busy' } as Refusal, corrected: false }
          : this.play(row, queued, { parent, confirmed });
        if (refusal?.rule) signals.set(refusal.rule, refusal.detail ?? queued.cmd.type);
        if (corrected) replace = true;
        const outcome: Outcome = refusal
          ? { id: queued.id, ok: false, error: refusal.error }
          : { id: queued.id, ok: true };
        known.set(queued.id, outcome);
        fresh.push(outcome);
        return outcome;
      });
      if (results.some((r) => !r.ok)) replace = true;
      if (partOf(row.state) !== part) t.afterCommit(() => this.familyNews.look(row.familyId));

      const now = this.base.clock.now();
      const before = row.state;
      await this.players.refreshSeeds(t, row);
      if (row.state !== before) replace = true;
      if (fresh.length || row.changed || row.liveVersion !== this.live.version) {
        row.liveVersion = this.live.version;
        await rememberResults(t, row.id, fresh, now);
        for (const [rule, detail] of signals) await signal(t, row.id, rule, detail, now);
        await this.players.save(t, row);
      }
      return { rev: row.rev, results, ...(replace ? { state: row.state } : {}), liveVersion: this.live.version };
    });
  }

  private play(
    row: PlayerRow,
    queued: QueuedCommand,
    who: { parent: boolean; confirmed: boolean },
  ): { refusal?: Refusal; corrected: boolean } {
    const refuse = (error: GameErrorCode, rule?: SignalRule, detail?: string) => ({
      refusal: { error, ...(rule ? { rule } : {}), ...(detail ? { detail } : {}) },
      corrected: false,
    });
    const read = readCommand(queued.cmd);
    if (!read.ok) {
      const type = queued.cmd.type;
      if (read.why === 'system') return refuse('forbidden', 'forged', type);
      return read.why === 'unknown' ? refuse('unknown') : refuse('invalid', 'malformed', type);
    }
    const { cmd } = read;
    // money belongs to the whole family and has rules of its own: PUT /v1/family/players/:id/safety
    if (cmd.type === 'safety.update' && (cmd.patch.purchases !== undefined || cmd.patch.monthlyCapCents !== undefined))
      return refuse('forbidden');
    const verdict = admit(row.guard, row.state, queued, cmd, this.base.clock.now());
    if (!verdict.ok) return refuse(verdict.error, verdict.rule, verdict.detail);
    try {
      const result = this.players.apply(row, cmd, { now: verdict.now, tz: verdict.tz, ...who });
      return result.ok ? { corrected: verdict.corrected } : refuse(result.error);
    } catch (error) {
      // the rules throw only for a mistake in our own code; one command must not block the player for ever
      this.base.log.error({ err: error, command: cmd.type }, 'a command broke the rules engine');
      return refuse('invalid');
    }
  }
}

/** The own part of the family quest. When it is another one than before, the others may have to know. */
const partOf = ({ quests: { family, familyNumber, familyWeek } }: PlayerState): string =>
  JSON.stringify([familyNumber, familyWeek, family.map((q) => [q.id, q.progress])]);

/** Results of commands that arrived before, for example because the reply was lost in a tunnel. */
async function knownResults(
  t: Tx,
  playerId: string,
  commands: readonly QueuedCommand[],
): Promise<Map<string, Outcome>> {
  if (!commands.length) return new Map();
  const rows = await t.query<{ id: string; error: GameErrorCode | null }>(
    'SELECT id, error FROM command_ids WHERE player_id = $1 AND id = ANY($2::TEXT[])',
    [playerId, commands.map((c) => c.id)],
  );
  return new Map(rows.map((r) => [r.id, r.error ? { id: r.id, ok: false, error: r.error } : { id: r.id, ok: true }]));
}

async function rememberResults(t: Tx, playerId: string, results: readonly Outcome[], now: number): Promise<void> {
  if (!results.length) return;
  await t.query(
    'INSERT INTO command_ids (player_id, id, error, at) SELECT $1, id, error, $2 FROM unnest($3::TEXT[], $4::TEXT[]) AS r (id, error)',
    [playerId, now, results.map((r) => r.id), results.map((r) => r.error ?? null)],
  );
}

/** Older commands are refused because of their time, so their ids are not needed any more. */
export const forgetOldCommands = (t: Queryable, now: number) =>
  t.query('DELETE FROM command_ids WHERE at < $1', [now - TRUST.maxAgeMs - 86_400_000]);
