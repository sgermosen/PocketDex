/**
 * The promise behind the whole game: whatever a family does, phone and server come to the same result. The phone keeps
 * its state in memory, the server writes its own one into the database after every request and reads it again, which
 * also changes the order of all keys.
 */
import type { Command, PlayerState, QueuedCommand } from '@game/core';
import { AGE_BANDS, DAY, execute, isSystemCommand, MINUTE, Rng } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cheerOff, Play } from '../../../../packages/core/test/support/play.ts';
import { later, likelyCommand, spoiled } from '../../../../packages/core/test/support/random-play.ts';
import { brokenPromises } from '../../../../packages/core/test/support/valid.ts';
import { compareLedger } from '../../src/services/ledger.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { START, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

/** More families find rarer things: FAMILIES=200 npx vitest run --project server same-result */
const families = Array.from({ length: Number(process.env.FAMILIES ?? 12) }, (_, i) => i + 1);
const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const accepted = new Map<string, number>();

/** A phone with the real app logic: play first, tell the server later. */
class Player {
  readonly phone: Phone;
  readonly play: Play;
  readonly rng: Rng;
  rev = 0;
  private lastAt: number;

  constructor(phone: Phone, rng: Rng, tz: number) {
    this.phone = phone;
    this.rng = rng;
    this.play = new Play({ content: world.services.live.content, now: world.clock.now(), tz, guest: false });
    this.play.parent = phone.role === 'adult';
    this.lastAt = world.clock.now();
  }

  async start(): Promise<void> {
    const { rev, state } = await this.phone.ok('GET /v1/player');
    this.rev = rev;
    this.play.state = state;
  }

  /** Something that an honest phone could send: it never claims more time than there was. */
  private next(): Command {
    const { play, rng } = this;
    const cmd = likelyCommand(play, rng);
    if (isSystemCommand(cmd)) return { type: 'tick', activeMs: 0 };
    const passed = play.now - this.lastAt;
    if (cmd.type === 'tick') return { ...cmd, activeMs: Math.round(Math.min(cmd.activeMs, passed)) };
    if (cmd.type !== 'walk') return cmd;
    const ms = Math.round(Math.min(passed, 90 * MINUTE)) || 1;
    return { ...cmd, ms, meters: Math.min(cmd.meters, (ms / 1000) * 1.4) };
  }

  /** What the rules on the phone said to every command of the queue. */
  readonly said = new Map<string, string | undefined>();

  /** Plays without network for a while. Refused commands stay on the phone, like in the app. */
  offline(count: number, withRefused = false): QueuedCommand[] {
    const { play, rng, said } = this;
    const queue: QueuedCommand[] = [];
    for (let i = 0; i < count; i++) {
      play.wait(Math.round(later(play, rng)));
      if (rng.chance(0.02)) play.tz = rng.pick([-480, 0, 60, 330, 780]);
      const cmd = this.next();
      const result = execute(play.state, copy(cmd), play.ctx);
      if (!result.ok && !withRefused) continue;
      this.lastAt = play.now;
      if (result.ok) {
        play.state = result.state;
        accepted.set(cmd.type, (accepted.get(cmd.type) ?? 0) + 1);
      }
      const [entry] = this.phone.queue([cmd], play.now, play.tz);
      said.set(entry!.id, result.ok ? undefined : result.error);
      queue.push(entry!);
    }
    return queue;
  }

  /** The server has given new seeds while it answered. The phone gets them as part of the state. */
  withSeeds(theirs: PlayerState): PlayerState {
    const { state } = this.play;
    if (JSON.stringify(Object.entries(theirs.seeds).sort()) === JSON.stringify(Object.entries(state.seeds).sort()))
      return state;
    const result = execute(
      state,
      { type: 'sys.seeds', seeds: theirs.seeds },
      { ...this.play.ctx, now: theirs.updatedAt },
    );
    if (!result.ok) throw new Error(result.message);
    return result.state;
  }
}

async function family(seed: number, batches: number): Promise<void> {
  const rng = new Rng(seed);
  world.clock.set(Math.max(world.clock.now(), START + Math.floor(rng.range(0, 40)) * DAY));
  const parent = await world.parent();
  const phone = rng.chance(0.5)
    ? parent
    : await world.kid(parent, { ageBand: rng.pick(AGE_BANDS.filter((a) => a !== 'adult')) });
  const player = new Player(phone, rng, rng.pick([-480, 0, 60, 330, 780]));
  await player.start();

  for (let i = 0; i < batches; i++) {
    const withRefused = rng.chance(0.15);
    const queue = player.offline(1 + Math.floor(rng.range(0, 40)), withRefused);
    // the clock of the server follows the one of the phone, sometimes a while later
    world.clock.set(
      Math.max(world.clock.now(), player.play.now) + (rng.chance(0.1) ? Math.round(rng.range(0, 2 * DAY)) : 0),
    );
    const old = queue.filter((q) => q.at < world.clock.now() - 7 * DAY);
    expect(old).toEqual([]);

    const { status, body } = await phone.sync(player.rev, queue);
    expect(status).toBe(200);
    const theirs = body.results.map((r, n) => ({ cmd: queue[n]!.cmd, error: r.error }));
    expect(theirs, `family ${seed}, request ${i}`).toEqual(
      queue.map(({ id, cmd }) => ({ cmd, error: player.said.get(id) })),
    );
    if (rng.chance(0.2)) expect((await phone.sync(player.rev, queue)).body.results).toEqual(body.results);

    const stored = await world.services.players.read(world.db, phone.id);
    if (body.state) expect(body.state).toEqual(stored.state);
    else expect(stored.state.seeds).toEqual(player.play.state.seeds);
    const mine = player.withSeeds(stored.state);
    expect(stored.state, `family ${seed}, request ${i}`).toEqual(copy(mine));
    expect(stored.rev).toBe(body.rev);
    // the phone goes on with its own object whenever the server has nothing to correct
    if (body.state) player.play.state = body.state;
    player.rev = body.rev;
    player.play.now = Math.max(player.play.now, world.clock.now());
  }
  expect(await compareLedger(world.db, phone.id, player.play.state)).toEqual([]);
}

describe('phone and server', () => {
  it.each(families)('agree about everything that family %i does', (seed) => family(seed, 12), 60_000);

  it('have really tried most things', () => {
    for (const type of [
      'tick',
      'walk',
      'outing.start',
      'outing.end',
      'purify.start',
      'purify.feeling',
      'purify.round',
      'purify.seal',
      'starter.choose',
      'item.use',
      'creature.feed',
      'creature.team',
      'shop.buy',
      'quest.claim',
    ])
      expect(accepted.get(type) ?? 0, type).toBeGreaterThan(0);
  });
});

describe('a Cheer-Off', () => {
  it('is played on the phone and calculated again on the server', async () => {
    const { content } = world.services.live;
    const realm = [...content.realms].sort((a, b) => a.order - b.order)[0]!;
    const index = realm.stages.findIndex((s) => s.match);
    const def = realm.stages[index]!;
    const phone = await world.parent();
    const player = new Player(phone, new Rng(5), 0);
    await player.start();
    const { play } = player;
    play.run({ type: 'starter.choose', speciesId: content.starters[0]! });
    play.run({ type: 'creature.team', uids: Object.keys(play.state.creatures) });
    const story = (goals: number[], cleared: boolean) => ({
      goals,
      bonus: [],
      cleared,
      stars: cleared ? (1 as const) : (0 as const),
      bonusClaimed: false,
    });
    play.set((s) => {
      const progress = s.realms[realm.id]!;
      progress.stage = index;
      for (const done of realm.stages.slice(0, index))
        progress.stages[done.id] = story(
          done.goals.map(() => 9999),
          true,
        );
      progress.stages[def.id] = story(
        def.goals.map((g) => (g.kind === 'match' ? 0 : 9999)),
        false,
      );
      for (const c of Object.values(s.creatures)) c.level = 40;
    });
    await world.db.query('UPDATE players SET state = $2 WHERE id = $1', [phone.id, JSON.stringify(play.state)]);

    const fight = cheerOff(play, def.id, 0.9);
    const forged = { ...fight, actions: fight.actions.slice(0, 1) };
    // hearts of a team that this is not, or of no team at all
    const strange = [[0, 0], [0, 0, 0, 0], [6], [-1], [0.5], ['0'], [null], [], '0', {}, null].map(
      (hearts) => ({ ...fight, hearts }) as unknown as Command,
    );
    // won on the phone, and a second time with the same seed
    const result = execute(play.state, fight, play.ctx);
    if (!result.ok) throw new Error(result.message);
    expect(result.state.stats.matchesWon).toBe(1);
    const { body } = await phone.sync(player.rev, phone.queue([...strange, fight, fight]));
    const errors = body.results.map((r) => r.error);
    expect(errors).toEqual([...strange.map(() => 'invalid'), undefined, expect.any(String)]);
    expect(body.state).toEqual(copy(result.state));

    // whoever only says that it was won has lost
    const other = await world.parent();
    await world.db.query(
      'UPDATE players SET state = jsonb_set($2::JSONB, $3, to_jsonb($1::TEXT)) WHERE id = $1::UUID',
      [other.id, JSON.stringify(play.state), ['id']],
    );
    const { rev } = await other.ok('GET /v1/player');
    const answer = await other.sync(rev, other.queue([forged]));
    expect((await other.ok('GET /v1/player')).state.stats.matchesWon).toBe(0);
    expect(answer.status).toBe(200);
  });
});

describe('a phone that sends nonsense', () => {
  it('gets an answer for every command and keeps a healthy player', async () => {
    const rng = new Rng(77);
    const phone = await world.parent();
    const player = new Player(phone, rng, 0);
    await player.start();
    for (let i = 0; i < 12; i++) {
      const queue = player.offline(40, true).map((q) => (rng.chance(0.5) ? { ...q, cmd: spoiled(q.cmd, rng) } : q));
      world.clock.set(Math.max(world.clock.now(), player.play.now));
      const { status, body } = await phone.sync(player.rev, queue);
      expect(status).toBe(200);
      expect(body.results.map((r) => r.id)).toEqual(queue.map((q) => q.id));
      const stored = await phone.ok('GET /v1/player');
      const rolled = execute(stored.state, { type: 'tick', activeMs: 0 }, player.play.ctx);
      expect(rolled.ok).toBe(true);
      if (rolled.ok) expect(brokenPromises(rolled.state, player.play.content, player.play.now)).toEqual([]);
      player.play.state = stored.state;
      player.rev = stored.rev;
    }
    expect(await compareLedger(world.db, phone.id, player.play.state)).toEqual([]);
    expect(world.log.filter((l) => l.includes('a command broke the rules engine'))).toEqual([]);
  });
});
