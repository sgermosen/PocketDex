/** The rehearsal of a Saturday, without any server: the recorder, the rhythm of a phone, the report, and what stops it. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { content } from '@game/content';
import type { QueuedCommand } from '@game/core';
import { MINUTE, newPlayer } from '@game/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PretendServer } from '../../apps/mobile/test/support/server.ts';
import { ManualTime, WEDNESDAY } from '../../apps/mobile/test/support/time.ts';
import type { ClientCommand } from '../../apps/server/src/services/command-schema.ts';
import { admit, newGuard } from '../../apps/server/src/services/guard.ts';
import { syncSchema } from '../../apps/server/src/services/sync.ts';
import { longSaves, minutesUntilEvening, noonFor, proveRehearsal } from '../load/families.ts';
import { heavySave } from '../load/kinds.ts';
import { megabytes, readUse } from '../load/machine.ts';
import { Phone } from '../load/phone.ts';
import type { Plan } from '../load/recorder.ts';
import { planOuting } from '../load/recorder.ts';
import type { Result, Sample } from '../load/report.ts';
import { Book, failures, limits, markdown, patternOf, upTo } from '../load/report.ts';
import { wishIn } from '../load/wish.mjs';

const MINUTES = 25;
const read = (path: string): string => readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

function newcomer() {
  const { state } = new PretendServer();
  return state;
}
const planFor = (state = newcomer()): Plan =>
  planOuting(content, state, { start: WEDNESDAY, tz: 0, minutes: MINUTES, route: 'a family' });

/** A phone in front of a pretend server that believes no time that has not passed, like the real one. */
async function setOut(state = newcomer(), lateMs = 0) {
  const time = new ManualTime();
  const server = new PretendServer();
  server.state = state;
  server.clock = () => time.now;
  const guard = newGuard(time.now);
  const doubted: string[] = [];
  const seen = new Set<string>();
  const letters: Array<{ at: number; commands: QueuedCommand[] }> = [];
  server.before = (route, body) => {
    if (route !== 'POST /v1/player/sync') return;
    const { commands } = syncSchema.parse(body);
    letters.push({ at: time.now, commands });
    for (const queued of commands) {
      if (seen.has(queued.id)) continue;
      seen.add(queued.id);
      const verdict = admit(guard, server.state, queued, queued.cmd as ClientCommand, time.now);
      if (!verdict.ok) doubted.push(`${queued.cmd.type}: ${verdict.detail}`);
    }
  };
  const book = new Book();
  const phone = new Phone({
    playerId: server.state.id,
    role: 'kid',
    net: server.net,
    book,
    tz: 0,
    now: () => time.now,
    timers: { set: (run, ms) => time.set(run, ms + lateMs), clear: (id) => time.clear(id) },
  });
  const opened = phone.open();
  await time.pass(1_000 + 2 * lateMs);
  await opened;
  const plan = planOuting(phone.content, phone.player, { start: time.now, tz: 0, minutes: MINUTES, route: 'a family' });
  return { time, server, book, phone, plan, letters, doubted };
}
type Outing = Awaited<ReturnType<typeof setOut>>;

async function playAll({ time, phone, plan }: Outing, during?: () => void): Promise<string | null> {
  const playing = phone.play(plan);
  await time.pass((MINUTES / 2) * MINUTE);
  during?.();
  await time.pass(plan.steps.at(-1)!.at - time.now + 1_000);
  await playing;
  const compared = phone.compare();
  await time.pass(15 * MINUTE);
  return compared;
}

describe('an outing that is recorded first', () => {
  it('leads from the handshake to the campfire, and somebody was helped on the way', () => {
    const { steps, end } = planFor();
    const kinds = steps.flatMap((s) => (s.do === 'run' ? [s.cmd.type] : []));
    expect(kinds.slice(0, 2)).toEqual(['starter.choose', 'outing.start']);
    expect(kinds).toContain('outing.end');
    expect(kinds.filter((kind) => kind === 'purify.start').length).toBeGreaterThan(3);
    expect(end.stats.purified).toBeGreaterThan(3);
    expect(end.stats.meters).toBeGreaterThan(500);
  });

  it('takes as long as it takes: walking is said every five seconds, and nobody taps faster than a child', () => {
    const { steps } = planFor();
    const campfire = steps.find((s) => s.do === 'run' && s.cmd.type === 'outing.end')!;
    expect(campfire.at - WEDNESDAY).toBeGreaterThan(15 * MINUTE);
    expect(campfire.at - WEDNESDAY).toBeLessThan(30 * MINUTE);
    let last = { at: Number.NEGATIVE_INFINITY, isWalk: false };
    for (const step of steps) {
      expect(step.at).toBeGreaterThanOrEqual(last.at);
      if (step.do !== 'run') continue;
      const isWalk = step.cmd.type === 'walk';
      if (!isWalk && !last.isWalk) expect(step.at - last.at).toBeGreaterThanOrEqual(1_500);
      if (step.cmd.type === 'walk') expect(step.cmd.ms).toBeLessThanOrEqual(5_000);
      last = { at: step.at, isWalk };
    }
  });

  it('leaves out what only the server or a grown-up may do', () => {
    const { steps } = planFor(longSaves(1, WEDNESDAY)[0]);
    const kinds = steps.flatMap((s) => (s.do === 'run' ? [s.cmd.type] : []));
    expect(kinds.filter((kind) => kind.startsWith('sys.') || kind === 'safety.update')).toEqual([]);
  });

  it('shows the same places to everybody who walks together', () => {
    const met = (id: string, route: string): number[] =>
      planOuting(
        content,
        { ...newPlayer(content, { id, now: WEDNESDAY }), seeds: { '2026-10-14': 7 } },
        { start: WEDNESDAY, tz: 0, minutes: MINUTES, route },
      ).steps.flatMap((s) =>
        s.do === 'run' && s.cmd.type === 'purify.start' && s.cmd.from.kind === 'wild' ? [s.cmd.from.slot] : [],
      );
    const child = met('child', 'family 1');
    const both = (others: number[]): number => others.filter((slot) => child.includes(slot)).length;
    expect(both(met('grown-up', 'family 1'))).toBeGreaterThan(0);
    expect(both(met('grown-up', 'family 2'))).toBe(0);
  });
});

describe('a pretended phone', () => {
  it('sends a tap within two seconds and pure walking once a minute, and the server believes all of it', async () => {
    const outing = await setOut();
    expect(await playAll(outing)).toBeNull();
    const { letters, book, doubted, plan } = outing;
    expect(doubted).toEqual([]);
    expect([...book.refused, ...book.gone]).toEqual([]);
    expect(book.lost).toEqual([]);
    for (const { at, commands } of letters)
      for (const { cmd, at: happened } of commands)
        expect(at - happened).toBeLessThanOrEqual(['walk', 'tick'].includes(cmd.type) ? 60_000 : 2_000);
    const minutes = (plan.steps.at(-1)!.at - plan.steps[0]!.at) / MINUTE;
    expect(letters.length / minutes).toBeGreaterThan(1);
    expect(letters.length / minutes).toBeLessThan(8);
    // neighbouring steps travel as one walk
    const walks = plan.steps.filter((s) => s.do === 'run' && s.cmd.type === 'walk').length;
    expect(book.commands).toBeLessThan(plan.steps.length - walks / 2);
  });

  it('taps at the moment of the plan, even if the computer with a thousand phones is late', async () => {
    const outing = await setOut(newcomer(), 900);
    expect(await playAll(outing)).toBeNull();
    const planned = new Set(outing.plan.steps.map((step) => step.at));
    // the first one is the app itself: it has just been opened
    const [, ...said] = outing.letters.flatMap(({ commands }) => commands);
    expect(said.length).toBeGreaterThan(50);
    expect(said.filter(({ at }) => !planned.has(at))).toEqual([]);
    expect([...outing.book.gone]).toEqual([]);
  });

  it('loses nothing when the server is away for a while, and with two months of play behind it', async () => {
    const [save] = longSaves(1, WEDNESDAY);
    const outing = await setOut({ ...save!, id: 'player-1', guest: false });
    const { server, time } = outing;
    const problem = await playAll(outing, () => {
      server.online = false;
      time.set(() => {
        server.online = true;
      }, 90_000);
    });
    expect(problem).toBeNull();
    expect(outing.doubted).toEqual([]);
  });

  it('notices when the server has less than was played, even if both agree', async () => {
    const outing = await setOut();
    const problem = await playAll(outing, () =>
      outing.server.change((state) => ({ ...state, stats: { ...state.stats, purified: 0 } })),
    );
    expect(problem).toMatch(/^purified: \d+ instead of \d+$/);
    expect(failures({ book: outing.book })[0]).toContain('1 phones have lost something');
  });

  it('counts what the server refuses by its reason', async () => {
    const outing = await setOut();
    const { book, phone, server, time } = outing;
    // everything from now on seems to come from the future
    server.clock = () => time.now - 60 * MINUTE;
    phone.game.store.getState().run({ type: 'starter.choose', speciesId: content.starters[0]! });
    await time.pass(3_000);
    expect(book.refused.get('starter.choose: invalid')).toBe(1);
  });
});

describe('the afternoon', () => {
  it('begins at noon for everybody, whatever time it is here', () => {
    for (let hour = 0; hour < 24; hour++) {
      const now = Date.UTC(2026, 11, 30, hour, 40);
      const tz = noonFor(now);
      expect(tz).toBeGreaterThanOrEqual(-12 * 60);
      expect(tz).toBeLessThanOrEqual(14 * 60);
      expect(minutesUntilEvening(tz, now)).toBe(7 * 60 + 20);
    }
  });
});

describe('a guest with a whole game', () => {
  it('has two and a half megabytes of friends, none of them twice, and fits through the door', () => {
    const save = longSaves(1, WEDNESDAY)[0]!;
    const heavy = heavySave(save, 2.5 * 1024 * 1024);
    const size = JSON.stringify({ state: heavy }).length;
    expect(size).toBeGreaterThan(2.5 * 1024 * 1024);
    expect(size).toBeLessThan(4 * 1024 * 1024);
    expect(Object.entries(heavy.creatures).every(([uid, friend]) => friend.uid === uid)).toBe(true);
    expect(Object.keys(save.creatures).length).toBeLessThan(Object.keys(heavy.creatures).length);
  });
});

describe('the report', () => {
  const sample = (processor: number, lateMs = 5): Sample => ({
    at: 0,
    machine: 0.5,
    tool: { processors: 0.25, lateMs },
    containers: { 'server-1': { processor, memory: 0.5, megabytes: 384 } },
  });
  const result = (book: Book, samples: Sample[] = []): Result => ({
    title: 'Ten phones',
    version: '1.2.3',
    startedAt: Date.UTC(2026, 11, 30, 12),
    seconds: 100,
    phones: 10,
    book,
    samples,
  });
  function hundred(): Book {
    const book = new Book();
    for (let i = 1; i <= 100; i++) book.answered('GET /v1/live', i * 10, i === 100 ? 503 : 200, i * 100);
    return book;
  }

  it('says what the middle and the slowest had to wait', () => {
    expect(upTo(0.95, [])).toBe(0);
    expect(upTo(0.5, [1, 2, 3])).toBe(2);
    const [row] = hundred().rows();
    expect(row).toMatchObject({ count: 100, middle: 500, slow5: 950, slow1: 990, slowest: 1_000, again: 1, errors: 0 });
    expect(hundred().busiest()).toBeCloseTo(9.9);
  });

  it('puts thousands of addresses into few rows', () => {
    expect(patternOf('/v1/atlas/12/2177/1420')).toBe('/v1/atlas/12/:x/:y');
    expect(patternOf(`/v1/assets/files/${'a1'.repeat(32)}`)).toBe('/v1/assets/files/:sha256');
    expect(patternOf('/v1/family/players/0199b1f0-7a3b-7c11-8a00-0123456789ab/pair-code?x=1')).toBe(
      '/v1/family/players/:id/pair-code',
    );
  });

  it('is a table for a document', () => {
    const text = markdown(result(hundred(), [sample(0.4), sample(0.6)]));
    expect(text).toContain('### Ten phones');
    expect(text).toContain('version 1.2.3, 2 minutes, 10 phones. 1.0 requests a second');
    expect(text).toMatch(/\| GET \/v1\/live \| 100 +\| 500 ms \| 950 ms +\| 990 ms +\| 1\.0 s +\| 1 +\| 0 +\|/);
    expect(text).toMatch(/\| server-1 +\| 50 % +\| 60 % +\| 384 MB \| 384 MB, 50 % \|/);
    expect(text).toContain('**Good.**');
    for (const line of text.split('\n').filter((l) => l.startsWith('|'))) expect(line.endsWith('|')).toBe(true);
  });

  it('tells a mistake from a machine that is full', () => {
    const slow = hundred();
    for (let i = 0; i < 20; i++) slow.answered('POST /v1/player/sync', 4_000, 200, 0);
    expect(failures({ book: slow })).toEqual([]);
    expect(limits({ book: slow, samples: [sample(0.9)] })).toEqual([
      '1 of 20 answers needs longer than 4.0 s',
      '1 of 100 answers needs longer than 4.0 s',
      'server-1 uses 90 % of its processor on average',
    ]);
    expect(markdown(result(slow))).toContain('too much for this machine');

    const broken = hundred();
    broken.answered('POST /v1/player/sync', 10, 502, 0);
    broken.answered('POST /v1/player/sync', 10, 'ECONNRESET', 0);
    for (let i = 0; i < 98; i++) broken.settled('walk', undefined);
    broken.settled('purify.start', 'notReady');
    broken.impossible('purify.start', 'notFound');
    const [errors, refused] = failures({ book: broken });
    expect(errors).toBe('requests that failed: 1 × POST /v1/player/sync 502, 1 × POST /v1/player/sync ECONNRESET');
    expect(refused).toBe('2.0 % of the commands were refused: 1 × purify.start: notReady, 1 × purify.start: notFound');
  });

  it('reads what Docker says as a share of what a container may use', () => {
    expect(megabytes('512MiB / 1.5GiB')).toEqual([512, 1_536]);
    expect(readUse({ CPUPerc: '150.00%', MemUsage: '256MiB / 1GiB' }, 2)).toEqual({
      processor: 0.75,
      memory: 0.25,
      megabytes: 256,
    });
  });
});

describe('never against real families', () => {
  afterEach(() => vi.unstubAllGlobals());
  const session = { token: 't', secret: 's', playerId: 'p', role: 'adult', expiresAt: 0 } as const;
  const ask = (status: number, error: string): Promise<void> => {
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ error, message: '' }), { status }));
    return proveRehearsal({ server: 'http://localhost:1', network: '10.0.0.7', book: new Book() }, session);
  };

  it('stops when a proof that anybody can make is refused, as production does it', async () => {
    await expect(ask(403, 'integrity')).rejects.toThrow('STOPPED');
    await expect(ask(401, 'session')).rejects.toThrow('STOPPED');
    await expect(ask(422, 'importRefused')).resolves.toBeUndefined();
  });

  it('believes pretended networks only in the copy for the rehearsal', () => {
    expect(read('infra/caddy/Caddyfile')).not.toContain('trusted_proxies');
    for (const stage of ['base', 'production', 'staging'])
      expect(read(`infra/compose.${stage}.yml`)).not.toMatch(/TRUST_PROXY: "2"/);
  });

  it('starts on GitHub only when somebody writes [load], and never for a pull request', () => {
    const workflow = read('.github/workflows/load.yml');
    expect(workflow).not.toContain('pull_request');
    expect(workflow).not.toMatch(/https?:\/\/(?!localhost)/);
    expect(workflow).toContain("contains(join(github.event.commits.*.message), '[load]')");
  });

  it('reads the wish out of a message, and lets nothing else get to the command line', () => {
    const wish = '[load] families=5,10 minutes=3 parts=walk,line';
    expect(wishIn(['Work in progress', `T-112\n\n${wish}\nCo-Authored-By: somebody`])).toBe(
      'families=5,10 minutes=3 parts=walk,line',
    );
    expect(wishIn(['The word [load] in a sentence'])).toBeNull();
    expect(wishIn(['[load] families=5;reboot $(id) pace=0.5 out=/etc'])).toBe('pace=0.5');
  });
});
