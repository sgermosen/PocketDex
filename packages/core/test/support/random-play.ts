/** A family that taps everywhere: mostly things that make sense, sometimes complete nonsense. */
import type { Command, GameContent, PlayerState } from '../../src/index.ts';
import {
  allQuests,
  COSMETIC_SLOTS,
  currentStage,
  glowUpCheck,
  inDailyWindow,
  MINUTE,
  matchSeed,
  minuteOfDay,
  questDone,
  type Rng,
  rideGuests,
  spawnWindow,
  WALK_MODES,
  weekOf,
} from '../../src/index.ts';
import { cheerOff, type Play } from './play.ts';

/** Only values that survive a trip through JSON, like everything that a phone sends. */
const NONSENSE = [-1, 0, 0.5, 1e308, 2 ** 53, '', '__proto__', 'constructor', 'nothing', null, true, [], {}];

const anyOf = <T>(rng: Rng, list: readonly T[]): T | undefined => (list.length ? rng.pick(list) : undefined);

/** A command that fits the situation more or less. */
export function likelyCommand(p: Play, rng: Rng): Command {
  const { state: s, content: c } = p;
  const uid = anyOf(rng, Object.keys(s.creatures)) ?? 'nobody';
  const item = anyOf(rng, Object.keys(s.bag)) ?? rng.pick(c.items).id;
  const e = s.encounter;
  if (e && rng.chance(0.8)) {
    if (rng.chance(0.03)) return { type: 'purify.leave' };
    if (e.phase === 'feel') return { type: 'purify.feeling', guess: rng.pick(e.feelings) };
    if (e.phase === 'ribbon')
      return { type: 'purify.seal', quality: rng.next(), ...(rng.chance(0.3) ? { duet: true } : {}) };
    const treat = rng.chance(0.2)
      ? anyOf(
          rng,
          Object.keys(s.bag).filter((id) => c.itemById.get(id)?.kind === 'treat'),
        )
      : undefined;
    return { type: 'purify.round', charm: rng.pick(e.charms), score: rng.next(), ...(treat ? { treat } : {}) };
  }
  const walk = (): Command => ({
    type: 'walk',
    meters: rng.chance(0.1) ? rng.range(100, 2000) : rng.range(1, 60),
    ms: 60_000,
    mode: rng.chance(0.85) ? 'steps' : rng.pick(WALK_MODES),
    ring: rng.pick([0, 1, 2] as const),
  });
  const finished = allQuests(s).find((q) => questDone(q) && !q.claimed);
  const growing = Object.values(s.creatures).find((x) => glowUpCheck(s, x, c, p, true)?.ready);
  const emptyPot = s.pots.find((x) => !x.seed);
  const ripe = s.pots.find((x) => x.seed && x.seed.walked >= x.seed.meters);
  const seeds = [
    ...s.seedBox.map((x) => ({ seedId: x.id })),
    ...Object.keys(s.bag).flatMap((id) => (c.itemById.get(id)?.kind === 'seed' ? [{ item: id }] : [])),
  ];
  const choices: Array<[number, () => Command]> = [
    // some afternoons are lazy: their lantern runs dry
    [s.nextUid % 40 < 25 ? 30 : 2, walk],
    [6, () => ({ type: 'tick', activeMs: rng.range(0, 3 * MINUTE) })],
    [s.outing ? 1 : 60, () => ({ type: 'outing.start', together: rng.chance(0.7) })],
    [s.outing?.sunset ? 8 : 0.5, () => ({ type: 'outing.end' })],
    [0.5, () => ({ type: 'outing.extend' })],
    [
      s.personal.length ? 12 : 1,
      () => ({
        type: 'purify.start',
        from: { kind: 'personal', id: anyOf(rng, s.personal)?.id ?? 'gone' },
        mode: rng.chance(0.8) ? 'steps' : 'stroll',
      }),
    ],
    [
      6,
      () => ({
        type: 'purify.start',
        from: {
          kind: 'wild',
          slot: Math.floor(rng.next() * 60),
          window: spawnWindow(p.now) - (rng.chance(0.1) ? 1 : 0),
          ring: rng.pick([0, 1, 2] as const),
        },
        mode: 'steps',
      }),
    ],
    [
      2,
      () => ({
        type: 'well.open',
        at: rng.chance(0.5) ? { kind: 'map', slot: Math.floor(rng.next() * 40) } : { kind: 'walkby' },
      }),
    ],
    [s.flags['starter'] ? 0.1 : 20, () => ({ type: 'starter.choose', speciesId: rng.pick(c.starters) })],
    [1, () => ({ type: 'creature.buddy', uid: rng.chance(0.1) ? null : uid })],
    [1, () => ({ type: 'creature.team', uids: Object.keys(s.creatures).slice(0, Math.floor(rng.next() * 4)) })],
    [4, () => ({ type: 'creature.feed', uid, item })],
    [3, () => ({ type: 'creature.level', uid })],
    [growing ? 6 : 1, () => ({ type: 'creature.glowup', uid: growing?.uid ?? uid, together: rng.chance(0.5) })],
    [1, () => ({ type: 'creature.release', uids: [uid, uid] })],
    [0.5, () => ({ type: 'creature.rename', uid, nickname: rng.pick(['Bob', '', 'Zoë', 'much too long for a name']) })],
    [0.5, () => ({ type: 'creature.favourite', uid, on: rng.chance(0.5) })],
    [2, () => ({ type: 'talk', speciesId: anyOf(rng, Object.keys(s.album)) ?? 'nobody' })],
    [
      emptyPot && seeds.length ? 8 : 1,
      () => ({ type: 'pot.plant', pot: emptyPot?.id ?? 1, ...(anyOf(rng, seeds) ?? { item }) }),
    ],
    [ripe ? 8 : 1, () => ({ type: 'pot.open', pot: ripe?.id ?? 1 + Math.floor(rng.next() * 4) })],
    [
      5,
      () => ({
        type: 'item.use',
        item,
        ...(rng.chance(0.5) ? { guest: anyOf(rng, rideGuests(c, s, p, 2)) ?? 'nobody' } : {}),
      }),
    ],
    [finished ? 8 : 1, () => ({ type: 'quest.claim', id: (finished ?? anyOf(rng, s.quests.walk))?.id ?? 'none' })],
    [0.5, () => ({ type: 'quest.swap', id: anyOf(rng, allQuests(s))?.id ?? 'none' })],
    [2, () => ({ type: 'stage.bonus', stage: rng.pick(rng.pick(c.realms).stages).id })],
    [0.5, () => ({ type: 'realm.select', realm: rng.pick(c.realms).id })],
    [0.3, () => ({ type: 'realm.introSeen', realm: s.realm })],
    [0.3, () => ({ type: 'globe.place', flavour: Math.floor(rng.next() * 64) })],
    [5, () => matchCommand(p, rng)],
    [3, () => ({ type: 'shop.buy', offer: rng.pick(c.offers).id })],
    [1, () => ({ type: 'wardrobe.equip', slot: rng.pick(COSMETIC_SLOTS), id: anyOf(rng, s.wardrobe.owned) ?? null })],
    [
      0.3,
      () => ({ type: 'profile.update', patch: { ageBand: rng.pick(['little', 'kid', 'tween', 'adult'] as const) } }),
    ],
    [0.3, () => ({ type: 'flag', key: `seen:${Math.floor(rng.next() * 9)}`, value: 1 })],
    [
      0.4,
      () => ({ type: 'safety.update', patch: { gentle: rng.chance(0.5), dailyMinutes: rng.pick([0, 30, 60, 240]) } }),
    ],
    [
      1,
      () => ({
        type: 'sys.family',
        number: s.quests.familyNumber + (rng.chance(0.1) ? 1 : 0),
        week: s.quests.familyWeek || weekOf('2026-10-14'),
        others: Math.floor(rng.range(0, 3000)),
      }),
    ],
    [1, () => ({ type: 'sys.match', stage: rng.pick(rng.pick(c.realms).stages).id })],
    [
      0.5,
      () => ({
        type: 'sys.grant',
        grants: [{ type: 'item', id: rng.pick(c.items).id, qty: 1 + Math.floor(rng.next() * 3) }],
        reason: 'gift',
      }),
    ],
    [
      0.3,
      () => ({
        type: 'sys.purchase',
        offer: rng.pick(c.offers.filter((o) => o.price.currency === 'real')).id,
        orderId: 'o',
      }),
    ],
    [0.2, () => ({ type: 'sys.revoke', grants: rng.pick(c.offers).grants, reason: 'refund' })],
    [0.4, () => trade(s, c, uid, rng)],
  ];
  return rng.weighted(choices.map(([w, make]) => [make, w] as const))();
}

function matchCommand(p: Play, rng: Rng): Command {
  const def = currentStage(p.state, p.content);
  if (!def?.match || !p.state.team.length)
    return { type: 'match.finish', stage: def?.id ?? 'none', seed: 1, actions: [] };
  if (rng.chance(0.2)) return { type: 'match.finish', stage: def.id, seed: matchSeed(p.state, def.id), actions: [] };
  return cheerOff(p, def.id, rng.next());
}

function trade(s: PlayerState, c: GameContent, giveUid: string, rng: Rng): Command {
  const speciesId = rng.pick(c.species.filter((x) => x.rarity !== 'legendary')).id;
  const receive = {
    uid: 'theirs',
    speciesId,
    level: 1 + Math.floor(rng.next() * 30),
    love: 500,
    prismatic: false,
    size: 'tiny' as const,
    metAt: 1,
    metRealm: s.realm,
    origin: 'wild' as const,
    buddyMeters: 0,
    sinceGlowUp: 0,
  };
  return { type: 'sys.trade', giveUid, receive };
}

/** The same command with one field replaced by nonsense. */
export function spoiled(cmd: Command, rng: Rng): Command {
  const copy = JSON.parse(JSON.stringify(cmd)) as Record<string, unknown>;
  const fields: Array<[Record<string, unknown>, string]> = [];
  const collect = (o: Record<string, unknown>): void => {
    for (const [k, v] of Object.entries(o)) {
      if (o === copy && k === 'type') continue;
      fields.push([o, k]);
      if (typeof v === 'object' && v !== null) collect(v as Record<string, unknown>);
    }
  };
  collect(copy);
  const at = anyOf(rng, fields);
  if (at) at[0][at[1]] = rng.pick(NONSENSE);
  return copy as unknown as Command;
}

/** Time goes on in leaps: seconds between two taps, sometimes hours or days. Nights are mostly skipped. */
export const later = (p: Play, rng: Rng): number =>
  inDailyWindow(minuteOfDay(p), p.state.safety.quietFrom, p.state.safety.quietTo) && rng.chance(0.2)
    ? rng.range(2, 9) * 60 * MINUTE
    : rng.chance(0.006)
      ? rng.range(6, 60) * 60 * MINUTE
      : rng.chance(0.02)
        ? rng.range(5, 90) * MINUTE
        : rng.range(1000, 40_000);
