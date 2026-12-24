/** Typed but strange: negative and huge numbers, NaN, ids that nobody knows, names that JavaScript reserves. */
import { describe, expect, it } from 'vitest';
import type { Command, PlayerState } from '../src/index.ts';
import { execute, spawnWindow, wellAt } from '../src/index.ts';
import { cheerOff, Play } from './support/play.ts';
import { toy } from './support/toy-content.ts';
import { brokenPromises } from './support/valid.ts';

const NUMBERS = [Number.NaN, Infinity, -Infinity, -1, -0, 0, 0.5, 1e6, 2 ** 31, 2 ** 53, 1e308, 5e-324];
const TEXTS = [
  '',
  ' ',
  '__proto__',
  'constructor',
  'toString',
  'hasOwnProperty',
  'length',
  '0',
  'x'.repeat(10_000),
  '\u0000',
  '😀',
];

/** A child in the middle of a walk, with a bit of everything. */
function busy(): Play {
  const p = new Play({ now: '2026-12-24T10:00:00Z' });
  for (const { id } of toy.items) p.has(id, 5);
  p.outside(true);
  p.run({ type: 'sys.purchase', offer: 'comet-seed', orderId: 'o' });
  p.walk(200);
  for (const id of ['play', 'zap', 'sprout']) p.friend(id, { love: 400, level: 4 });
  p.visitor('kite');
  p.set((s) => {
    s.wallet = { buttons: 5000, thread: 5000 };
    s.light.current = 15;
    s.walkWell = { id: 'w', placeSeed: 1, bornAt: p.now, expiresAt: p.now + 1e6 };
    s.realms['meadow']!.stage = 2;
    for (const id of ['m-walk', 'm-clear'])
      s.realms['meadow']!.stages[id] = { goals: [9999], bonus: [9, 9], cleared: true, stars: 3, bonusClaimed: false };
    s.realms['meadow']!.stages['m-match'] = {
      goals: [100, 0],
      bonus: [],
      cleared: false,
      stars: 0,
      bonusClaimed: false,
    };
  });
  return p;
}
const during = (phase: 'feel' | 'soothe' | 'ribbon'): Play => {
  const p = busy();
  p.meet('zap');
  if (phase === 'feel') return p;
  p.run({ type: 'purify.feeling', guess: p.state.encounter!.feelings[0]! });
  while (phase === 'ribbon' && p.state.encounter!.phase === 'soothe')
    p.run({ type: 'purify.round', charm: p.charm('soft')!, score: 1 });
  return p;
};

/** One working example of every command, with the situation that it belongs to. */
function examples(): Array<[Play, Command]> {
  const p = busy();
  const uid = p.state.buddy!;
  const other = Object.keys(p.state.creatures).find((u) => u !== uid)!;
  const receive = { ...p.state.creatures[other]!, uid: 'theirs', speciesId: 'comet' };
  const home = new Play();
  home.run({ type: 'starter.choose', speciesId: 'cozy' });
  const at = (cmd: Command): [Play, Command] => [p, cmd];
  return [
    at({ type: 'tick', activeMs: 1000 }),
    [home, { type: 'outing.start', together: true }],
    at({ type: 'outing.end' }),
    at({ type: 'outing.extend' }),
    at({ type: 'walk', meters: 40, ms: 30_000, mode: 'steps', ring: 1 }),
    at({ type: 'globe.place', flavour: 9 }),
    at({
      type: 'purify.start',
      from: { kind: 'wild', slot: wildSlot(p), window: spawnWindow(p.now), ring: 0 },
      mode: 'steps',
    }),
    at({ type: 'purify.start', from: { kind: 'personal', id: p.state.personal[0]!.id }, mode: 'steps' }),
    [during('feel'), { type: 'purify.feeling', guess: during('feel').state.encounter!.feelings[0]! }],
    [
      during('soothe'),
      { type: 'purify.round', charm: during('soothe').state.encounter!.charms[0]!, treat: 'apple', score: 0.5 },
    ],
    [during('ribbon'), { type: 'purify.seal', quality: 0.5, duet: true }],
    [during('feel'), { type: 'purify.leave' }],
    at({ type: 'well.open', at: { kind: 'map', slot: Array.from({ length: 99 }, (_, i) => i).find(wellAt)! } }),
    at({ type: 'well.open', at: { kind: 'walkby' } }),
    at({ type: 'creature.buddy', uid: other }),
    at({ type: 'creature.team', uids: [other] }),
    at({ type: 'creature.feed', uid, item: 'apple' }),
    at({ type: 'creature.level', uid }),
    at({
      type: 'creature.glowup',
      uid: Object.values(p.state.creatures).find((c) => c.speciesId === 'sprout')!.uid,
      together: true,
    }),
    at({ type: 'creature.release', uids: [Object.values(p.state.creatures).at(-1)!.uid] }),
    at({ type: 'creature.rename', uid, nickname: 'Bob' }),
    at({ type: 'creature.favourite', uid, on: true }),
    at({ type: 'pot.plant', pot: 1, item: 'seed-small' }),
    at({ type: 'pot.plant', pot: 1, seedId: p.state.seedBox[0]!.id }),
    at({ type: 'pot.open', pot: 1 }),
    at({ type: 'item.use', item: 'ride', guest: 'nobody' }),
    ...toy.items.map(({ id }) => at({ type: 'item.use', item: id })),
    at({ type: 'quest.claim', id: 'walk' }),
    at({ type: 'quest.swap', id: 'clear' }),
    at({ type: 'stage.bonus', stage: 'm-walk' }),
    at({ type: 'realm.select', realm: 'harbor' }),
    at({ type: 'realm.introSeen', realm: 'meadow' }),
    at(cheerOff(p, 'm-match')),
    at({ type: 'talk', speciesId: 'play' }),
    at({ type: 'shop.buy', offer: 'hat' }),
    at({ type: 'wardrobe.equip', slot: 'hat', id: 'hat-first' }),
    at({
      type: 'profile.update',
      patch: { nickname: 'Brave Lantern', locale: 'es', helper: 'little', ageBand: 'tween' },
    }),
    [new Play(), { type: 'starter.choose', speciesId: 'cozy' }],
    at({ type: 'flag', key: 'seen:x', value: 1 }),
    at({
      type: 'safety.update',
      patch: { radiusM: 500, quietFrom: 0, quietTo: 0, dailyMinutes: 30, outingMinutes: 30, monthlyCapCents: 5 },
    }),
    at({ type: 'sys.match', stage: 'm-match' }),
    at({ type: 'sys.family', number: 1, week: p.state.quests.familyWeek, others: 100 }),
    at({ type: 'sys.seeds', seeds: { '2026-12-24': 4 } }),
    at({
      type: 'sys.grant',
      grants: [
        { type: 'item', id: 'apple', qty: 1 },
        { type: 'xp', amount: 5 },
        { type: 'pass', days: 1 },
        { type: 'seed', speciesId: 'comet', meters: 900 },
      ],
      reason: 'gift',
    }),
    at({ type: 'sys.trade', giveUid: other, receive }),
    at({ type: 'sys.purchase', offer: 'rides', orderId: 'o' }),
    at({
      type: 'sys.revoke',
      grants: [
        { type: 'item', id: 'apple', qty: 1 },
        { type: 'pass', days: 3 },
      ],
      reason: 'refund',
    }),
  ];
}
const wildSlot = (p: Play): number =>
  Array.from({ length: 300 }, (_, i) => i).find(
    (slot) =>
      execute(
        p.state,
        { type: 'purify.start', from: { kind: 'wild', slot, window: spawnWindow(p.now), ring: 0 }, mode: 'steps' },
        p.ctx,
      ).ok,
  )!;

type Loose = Record<string, unknown>;
/** Every copy of a command in which one value was swapped for a strange one of the same type. */
function* variants(cmd: Command): Generator<Command> {
  const paths: string[][] = [];
  const collect = (v: unknown, path: string[]): void => {
    if (typeof v === 'object' && v !== null) for (const [k, x] of Object.entries(v)) collect(x, [...path, k]);
    else if (path.join() !== 'type') paths.push(path);
  };
  collect(cmd, []);
  for (const path of paths.slice(0, 40)) {
    const old = path.reduce<unknown>((o, k) => (o as Loose)[k], cmd);
    for (const strange of typeof old === 'number' ? NUMBERS : typeof old === 'string' ? TEXTS : [!old]) {
      const copy = JSON.parse(JSON.stringify(cmd)) as Loose;
      const parent = path.slice(0, -1).reduce<Loose>((o, k) => o[k] as Loose, copy);
      parent[path.at(-1)!] = strange;
      yield copy as unknown as Command;
    }
  }
}

const parentCtx = (p: Play) => ({ ...p.ctx, parent: true });
const checked = (state: PlayerState, p: Play): string[] => {
  const r = execute(state, { type: 'tick', activeMs: 0 }, p.ctx);
  return r.ok ? brokenPromises(r.state, toy, p.now) : [`the next tick says ${r.error}`];
};

describe('strange input', () => {
  const all = examples();

  it('the examples themselves work, apart from those that only show a refusal', () => {
    const refused = all.flatMap(([p, cmd]) => {
      const r = execute(p.state, cmd, parentCtx(p));
      return r.ok ? [] : [`${cmd.type}${'item' in cmd ? ` ${cmd.item}` : ''}: ${r.error}`];
    });
    expect(refused).toEqual([
      'pot.open: notReady',
      'item.use ride: notReady',
      'item.use apple: invalid',
      'item.use berry: invalid',
      'item.use seed-small: invalid',
      'item.use moon-button: invalid',
      'item.use key: notReady',
      'quest.claim: notReady',
      'realm.select: locked',
    ]);
  });

  it('is answered with an error or cut to size, and never leaves a broken state', () => {
    let tried = 0;
    for (const [p, cmd] of all) {
      for (const variant of variants(cmd)) {
        tried++;
        const what = () =>
          JSON.stringify(variant, (_, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v)).slice(
            0,
            300,
          );
        const r = execute(p.state, variant, parentCtx(p));
        if (!r.ok) {
          expect(r.error, `${what()}: ${r.message}`).not.toBe('unknown');
          continue;
        }
        expect(checked(r.state, p), what()).toEqual([]);
      }
    }
    expect(tried).toBeGreaterThan(700);
  });

  it('nothing at all is refused as well', () => {
    const p = busy();
    const before = JSON.stringify(p.state);
    for (const [, cmd] of all) {
      const r = execute(p.state, { type: cmd.type } as Command, parentCtx(p));
      if (r.ok) expect(checked(r.state, p), cmd.type).toEqual([]);
    }
    for (const rubbish of [
      {},
      { type: '__proto__' },
      { type: 'constructor' },
      { type: 5 },
      { type: 'sys.' },
      null,
      undefined,
      [],
      'tick',
      7,
    ]) {
      expect(execute(p.state, rubbish as unknown as Command, p.ctx)).toMatchObject({ ok: false, error: 'unknown' });
    }
    expect(JSON.stringify(p.state)).toBe(before);
  });

  it('does not reach into the prototype of anything', () => {
    const p = busy();
    for (const [q, cmd] of all) for (const variant of variants(cmd)) execute(q.state, variant, parentCtx(q));
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(({} as Loose)['seen']).toBeUndefined();
    expect(p.refused({ type: 'creature.feed', uid: '__proto__', item: 'apple' })).toBe('notFound');
    expect(p.refused({ type: 'item.use', item: 'constructor' })).toBe('notFound');
    expect(p.refused({ type: 'talk', speciesId: 'constructor' })).toBe('notFound');
    expect(p.refused({ type: 'stage.bonus', stage: '__proto__' })).toBe('notFound');
  });
});
