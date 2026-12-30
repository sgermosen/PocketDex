/** Invented families with real game states, built with the engine and the shipped content. The same seed gives the same world. */

import { contentWith, content as shipped } from '@game/content';
import type {
  AdminFriend,
  AdminOrder,
  AdminPlayerRow,
  AgeBand,
  Command,
  DevicePlatform,
  GameContent,
  ItemDef,
  LiveConfig,
  PauseInfo,
  PlayerState,
  RiskSignal,
  Species,
  StoreProvider,
} from '@game/core';
import {
  addCreature,
  BALANCE,
  DAY,
  dayKey,
  execute,
  HAIR_COLORS,
  HAIR_STYLES,
  HOUR,
  levelLimit,
  markAlbum,
  newPlayer,
  nickname,
  Rng,
  SKIN_TONES,
  xpToNext,
} from '@game/core';
import type { LedgerRow } from './ledger.ts';
import { inventedLedger, rowsOf } from './ledger.ts';

export interface FakePlayer {
  familyId: string;
  /** Address of the grown-up, only for the search. */
  email: string;
  role: 'adult' | 'kid';
  createdAt: number;
  lastDay: string;
  suspended: boolean;
  /** While `suspended`. */
  pause?: PauseInfo;
  risk: number;
  /** A person has looked at the signals and found them harmless. */
  cleared: boolean;
  state: PlayerState;
  friends: AdminFriend[];
  ledger: LedgerRow[];
  signals: RiskSignal[];
  devices: Array<{ id: string; platform: DevicePlatform; trust: 'verified' | 'basic'; lastDay: string }>;
}

export interface World {
  players: FakePlayer[];
  orders: AdminOrder[];
}

/** New York, without daylight saving: only for the invented days. */
const TZ = -300;

export function uuid(rng: Rng): string {
  const hex = Array.from({ length: 32 }, (_, i) =>
    (i === 12 ? 4 : i === 16 ? 8 + rng.int(0, 3) : rng.int(0, 15)).toString(16),
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const rowOf = (p: FakePlayer): AdminPlayerRow => ({
  playerId: p.state.id,
  familyId: p.familyId,
  role: p.role,
  nickname: p.state.profile.nickname,
  level: p.state.level,
  createdAt: p.createdAt,
  lastDay: p.lastDay,
  suspended: p.suspended,
  ...(p.pause ? { pause: p.pause } : {}),
  risk: p.risk,
});

/** Runs a server command on a player and writes what has moved into the ledger, like the real server. */
export function applyCommand(player: FakePlayer, command: Command, now: number, live: LiveConfig): string | undefined {
  const before = player.state;
  const result = execute(before, command, { now, tz: TZ, content: contentWith(live) });
  if (!result.ok) return result.message;
  player.state = result.state;
  player.ledger.unshift(...rowsOf(before, result.state, command, result.events, now));
  return undefined;
}

const LINES: ReadonlyArray<readonly [rarity: Species['rarity'], weight: number]> = [
  ['common', 52],
  ['uncommon', 28],
  ['rare', 14],
  ['epic', 5],
  ['legendary', 1],
];

function giveCreatures(
  rng: Rng,
  state: PlayerState,
  content: GameContent,
  count: number,
  from: number,
  now: number,
): void {
  const byRarity = new Map(LINES.map(([r]) => [r, content.species.filter((s) => s.rarity === r)]));
  const starter = content.speciesById.get(rng.pick(content.starters))!;
  const first = addCreature(state, {
    speciesId: starter.id,
    origin: 'starter',
    realm: state.realm,
    now: from,
    level: 3,
    love: 60 + count * 9,
    bound: true,
  });
  first.buddyMeters = count * 420;
  state.buddy = first.uid;
  markAlbum(state, starter.id, from, false);
  for (let i = 1; i < count; i++) {
    const list = byRarity.get(rng.weighted(LINES))!;
    if (!list.length) continue;
    const species = rng.pick(list);
    const at = Math.round(from + ((now - from) * i) / count);
    const prismatic = rng.chance(BALANCE.spawn.prismaticChance * 2);
    const creature = addCreature(state, {
      speciesId: species.id,
      origin: rng.weighted([
        ['wild', 62],
        ['walkby', 24],
        ['trail', 5],
        ['called', 4],
        ['seed', 4],
        ['trade', 1],
      ]),
      realm: species.realm === 'festival' ? state.realm : species.realm,
      now: at,
      level: Math.min(levelLimit(state.level), rng.int(1, 4) + Math.floor(rng.next() ** 3 * state.level * 1.6)),
      love: Math.round(rng.next() ** 3 * 900),
      prismatic,
      size: rng.weighted([
        ['tiny', 12],
        ['normal', 76],
        ['big', 12],
      ]),
    });
    if (rng.chance(0.1)) creature.nickname = 'Hidden';
    if (rng.chance(0.14)) creature.favourite = true;
    markAlbum(state, species.id, at, prismatic);
  }
}

/** Rules, points and wording of apps/server/src/services/signals.ts and of the places that call it. */
const SIGNALS: ReadonlyArray<{ rule: string; points: number; detail: string }> = [
  { rule: 'receipt', points: 40, detail: 'receipt was used for another order' },
  { rule: 'forged', points: 40, detail: 'sys.grant' },
  { rule: 'malformed', points: 20, detail: 'purify.round' },
  { rule: 'save', points: 20, detail: 'coins of the save' },
  { rule: 'integrity', points: 15, detail: 'no proof' },
  { rule: 'speed', points: 10, detail: 'encounters without a pause' },
  { rule: 'daily', points: 10, detail: 'creatures' },
  { rule: 'time', points: 5, detail: '47 minutes of walking too many' },
];

function addSignals(rng: Rng, player: FakePlayer, count: number, now: number): void {
  const since = Math.min(9 * DAY, now - player.createdAt);
  for (const s of rng.shuffle(SIGNALS).slice(0, count)) {
    player.signals.push({ ...s, at: now - Math.round(rng.range(0.03, 1) * since) });
    if (s.rule === 'integrity')
      player.devices.push({ id: uuid(rng), platform: 'android', trust: 'basic', lastDay: player.lastDay });
  }
  player.signals.sort((a, b) => b.at - a.at);
  player.risk = Math.min(
    100,
    player.signals.reduce((n, s) => n + s.points, 0),
  );
}

function makePlayer(
  rng: Rng,
  spec: { familyId: string; email: string; role: 'adult' | 'kid'; ageBand: AgeBand; createdAt: number; now: number },
): FakePlayer {
  const { now, createdAt } = spec;
  const id = uuid(rng);
  const ageDays = Math.max(1, (now - createdAt) / DAY);
  const eager = rng.next() ** 1.6;
  const state = newPlayer(shipped, {
    id,
    now: createdAt,
    profile: {
      nickname: nickname(rng.int(1, 1e9)),
      ageBand: spec.ageBand,
      locale: rng.weighted([
        ['en', 6],
        ['es', 3],
        ['pt', 1],
      ]),
      avatar: {
        body: spec.role === 'adult' ? 'tall' : spec.ageBand === 'little' ? 'small' : 'medium',
        skin: rng.pick(Object.keys(SKIN_TONES) as Array<keyof typeof SKIN_TONES>),
        hair: rng.pick(HAIR_STYLES),
        hairColor: rng.pick(Object.keys(HAIR_COLORS) as Array<keyof typeof HAIR_COLORS>),
        aid: rng.weighted([
          ['none', 8],
          ['glasses', 3],
          ['hearing-aid', 1],
          ['wheelchair', 1],
        ]),
        color: rng.pick(['#f2784b', '#4d9de0', '#7fb069', '#e15554', '#8e6bbf', '#f0a32a']),
      },
    },
  });
  const outings = Math.max(1, Math.round(ageDays * (0.18 + eager * 0.5)));
  state.level = Math.min(38, 1 + Math.floor((outings * (0.6 + eager)) ** 0.72));
  state.xp = Math.floor(xpToNext(state.level) * rng.next());
  giveCreatures(rng, state, shipped, Math.min(180, Math.round(3 + outings * (1.4 + eager * 2.2))), createdAt, now);
  state.wallet = { buttons: rng.int(20, 900), thread: rng.int(10, 1400) };
  state.light.current = rng.int(2, 24);
  const useful = shipped.items.filter((i: ItemDef) => i.kind !== 'gate');
  for (const item of rng.shuffle(useful).slice(0, rng.int(4, 11))) state.bag[item.id] = rng.int(1, 7);
  const meters = Math.round(outings * rng.range(700, 2300));
  const stepShare = spec.role === 'adult' ? 0.35 : 0.9;
  Object.assign(state.stats, {
    meters,
    stepMeters: Math.round(meters * stepShare),
    gpsMeters: Math.round(meters * (1 - stepShare)),
    purified: Object.keys(state.creatures).length + rng.int(0, 60),
    outings,
    together: Math.round(outings * rng.range(0.4, 1.8)),
    wells: Math.round(outings * 1.6),
    hatched: Math.floor(outings / 7),
    glowUps: Math.floor(outings / 11),
    matchesWon: Math.floor(outings / 5),
    trades: rng.chance(0.3) ? rng.int(1, 6) : 0,
  });
  state.trail.outings = outings;
  if (spec.role === 'adult')
    state.safety = {
      ...state.safety,
      purchases: rng.chance(0.4) ? 'on' : 'off',
      modes: { steps: true, stroll: true, gps: rng.chance(0.6) },
    };
  const idle = rng.weighted([
    [0, 46],
    [1, 20],
    [rng.int(2, 6), 18],
    [rng.int(7, 60), 16],
  ]);
  const lastSeen = Math.max(createdAt, now - idle * DAY);
  const lastDay = dayKey({ now: lastSeen, tz: TZ });
  return {
    familyId: spec.familyId,
    email: spec.email,
    role: spec.role,
    createdAt,
    lastDay,
    suspended: false,
    risk: 0,
    cleared: false,
    state,
    friends: [],
    ledger: inventedLedger(rng, state, createdAt, now),
    signals: [],
    devices: [
      {
        id: uuid(rng),
        platform: rng.pick(['ios', 'android']),
        trust: rng.chance(0.93) ? 'verified' : 'basic',
        lastDay,
      },
    ],
  };
}

/** Players of two families who know each other. Some still wait for the grown-up on the other side. */
function addFriends(rng: Rng, players: readonly FakePlayer[], now: number): void {
  const person = ({ state }: FakePlayer) => ({ playerId: state.id, nickname: state.profile.nickname });
  const yes = (p: FakePlayer, at: number) => {
    const by = p.role === 'adult' ? p : players.find((q) => q.familyId === p.familyId && q.role === 'adult')!;
    return { at, by: person(by) };
  };
  // the first one is whom the walk through the pages opens
  for (const one of players.filter((p) => p === players[0] || rng.chance(0.4))) {
    const other = rng.pick(players);
    if (other.familyId === one.familyId || one.friends.some((f) => f.playerId === other.state.id)) continue;
    const since = Math.round(rng.range(Math.max(one.createdAt, other.createdAt), now));
    const [mine, theirs] = [yes(one, since), rng.chance(0.8) ? yes(other, since) : undefined];
    const status = theirs ? 'friend' : 'waiting';
    one.friends.push({ ...person(other), status, since, yesHere: mine, ...(theirs ? { yesThere: theirs } : {}) });
    other.friends.push({ ...person(one), status, since, ...(theirs ? { yesHere: theirs } : {}), yesThere: mine });
  }
  // some of these friendships are over. Whoever has ended it, both sides show it in the same way
  for (const one of players.filter((p) => p === players[0] || rng.chance(0.15))) {
    const other = rng.pick(players);
    if (other.familyId === one.familyId || one.friends.some((f) => f.playerId === other.state.id)) continue;
    const since = Math.round(rng.range(Math.max(one.createdAt, other.createdAt), now));
    const ended = { at: Math.round(rng.range(Math.max(since, now - 90 * DAY), now)), by: person(other) };
    one.friends.push({ ...person(other), status: 'ended', since, ended });
    other.friends.push({ ...person(one), status: 'ended', since, ended });
  }
  // as the real server shows them: friends, then requests, then what is over, and the newest first
  const order = ['friend', 'waiting', 'ended'];
  for (const p of players)
    p.friends.sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.since - a.since);
}

/** The words of the real server. */
const NOTES: Partial<Record<AdminOrder['status'], string>> = {
  paid: 'lifetimeCap: Paid twice: it was there already',
  refunded: 'refunded by the store',
  failed: 'payment was declined',
};

function makeOrders(rng: Rng, players: readonly FakePlayer[], now: number): AdminOrder[] {
  const family = shipped.offers.filter((o) => o.section === 'family');
  const buyers = players.filter((p) => p.risk < 40);
  return Array.from({ length: 132 }, (): AdminOrder => {
    const buyer = rng.pick(buyers);
    const offer = rng.pick(family);
    const createdAt = Math.round(now - rng.next() ** 1.4 * Math.min(75 * DAY, now - buyer.createdAt));
    const old = now - createdAt > 2 * DAY;
    const status = rng.weighted<AdminOrder['status']>([
      ['granted', 80],
      ['refunded', 5],
      ['failed', 4],
      [old ? 'expired' : 'created', 9],
      [old ? 'granted' : 'paid', 2],
    ]);
    const provider: StoreProvider = buyer.devices[0]!.platform === 'ios' ? 'apple' : 'google';
    return {
      id: uuid(rng),
      offerId: offer.id,
      forPlayerId: buyer.state.id,
      price: offer.price,
      status,
      createdAt,
      provider,
      ...(NOTES[status] ? { note: NOTES[status] } : {}),
    };
  }).sort((a, b) => b.createdAt - a.createdAt);
}

export function makeWorld(now: number, families = 58, seed = 20): World {
  const rng = new Rng(seed);
  const players: FakePlayer[] = [];
  for (let f = 0; f < families; f++) {
    const familyId = uuid(rng);
    const createdAt = Math.round(now - rng.next() ** 1.3 * 150 * DAY - HOUR);
    const email = `parent${f + 1}@example.com`;
    const people: Array<['adult' | 'kid', AgeBand]> = [['adult', 'adult']];
    if (rng.chance(0.35)) people.push(['adult', 'adult']);
    for (
      let k = rng.weighted([
        [1, 5],
        [2, 4],
        [3, 1],
      ]);
      k > 0;
      k--
    )
      people.push(['kid', rng.pick(['little', 'kid', 'kid', 'tween'])]);
    for (const [role, ageBand] of people)
      players.push(makePlayer(rng, { familyId, email, role, ageBand, createdAt, now }));
  }
  const adults = players.filter((p) => p.role === 'adult');
  const suspicious = Math.min(7, Math.ceil(adults.length / 8));
  rng
    .shuffle(adults)
    .slice(0, suspicious)
    .forEach((p, i) => {
      addSignals(rng, p, i < 4 ? 3 : 2, now);
    });
  for (const p of players) if (!p.signals.length && rng.chance(0.12)) addSignals(rng, p, 1, now);
  const pause = (p: FakePlayer | undefined, days: number, more: Omit<PauseInfo, 'at'>): void => {
    if (p && !p.suspended) {
      const at = Math.max(p.createdAt, now - days * DAY);
      Object.assign(p, { suspended: true, pause: { at, ...more } });
    }
  };
  pause(adults.at(-2), 12, { why: 'robot' });
  // before there were letters
  pause(adults.at(-5), 40, {});
  // a whole family, but never the newest one: the walk through the pages opens it
  const { familyId: bothers } = adults.at(-8) ?? {};
  for (const p of players) if (p.familyId === bothers) pause(p, 3, { why: 'contact', family: true });
  players.sort((a, b) => b.createdAt - a.createdAt);
  const orders = makeOrders(rng, players, now);
  addFriends(rng, players, now);
  return { players, orders };
}
