/** One example of every command, and a child who can send it. Also what apps/server/test/old-apps keeps of every version that went out. */
import type { Command } from '../../src/index.ts';
import { execute, spawnWindow, wellAt } from '../../src/index.ts';
import { cheerOff, Play } from './play.ts';
import { toy } from './toy-content.ts';

/** A child in the middle of a walk, with a bit of everything. */
export function busy(): Play {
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
export function examples(): Array<[Play, Command]> {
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
