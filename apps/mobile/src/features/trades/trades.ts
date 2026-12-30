/** Whose turn it is at a table where two people trade, and who may lie on it. Nothing here knows React. */
import type {
  Creature,
  GameContent,
  MemberInfo,
  OfferedCreature,
  PlayerState,
  SafetySettings,
  TradeInfo,
} from '@game/core';
import { canTrade, levelWith, tradesWith } from '@game/core';
import type { Person } from '../../state/people-of.ts';

/**
 * wait = the other one is next. After both have nodded: sign = this grown-up says yes or no for the child on the other side,
 * grownUp = somebody else does. over = done, taken back or gone to sleep.
 */
export type Turn = 'answer' | 'nod' | 'wait' | 'sign' | 'grownUp' | 'over';

/** One side of the table. The one who was asked has shown nobody yet. */
export type Side = TradeInfo['to'];
export const sidesOf = ({ from, to }: TradeInfo, me: string): { mine: Side; other: Side } =>
  from.playerId === me ? { mine: from, other: to } : { mine: to, other: from };

const NOBODY: ReadonlySet<string> = new Set();
/** For whom this player says yes or no: the children at the table of a grown-up. A child signs for nobody. */
export function kidsOf(members: readonly Pick<MemberInfo, 'playerId' | 'role'>[], me: string): ReadonlySet<string> {
  if (!members.some(({ playerId, role }) => playerId === me && role === 'adult')) return NOBODY;
  return new Set(members.filter(({ role }) => role === 'kid').map(({ playerId }) => playerId));
}

/** What this player can do next. kids = those for whom it signs. */
export function myTurn(trade: TradeInfo, me: string, kids = NOBODY): Turn {
  switch (trade.status) {
    case 'open':
      return trade.to.playerId === me ? 'answer' : 'wait';
    case 'answered':
      return sidesOf(trade, me).mine.confirmed ? 'wait' : 'nod';
    case 'waitingParent':
      return kids.has(sidesOf(trade, me).other.playerId) ? 'sign' : 'grownUp';
    default:
      return 'over';
  }
}

/** The four lights above the table, in their order. */
export const STEPS = ['show', 'answer', 'nod', 'grownUp'] as const;
export type Light = 'on' | 'now' | 'off';
const REACHED: Partial<Record<TradeInfo['status'], number>> = { open: 1, answered: 2, waitingParent: 3, done: 4 };
/** Whoever took it back or fell asleep leaves a dark table: nothing says how far it had come. */
export function lights(trade: TradeInfo): Light[] {
  const reached = REACHED[trade.status];
  return STEPS.map((_, i) => (reached === undefined || i > reached ? 'off' : i < reached ? 'on' : 'now'));
}

/** The one sentence about a table: `trade.line.<this>`. */
export type Line =
  'answer' | 'look' | 'nod' | 'nodToo' | 'waitAnswer' | 'waitNod' | 'grownUp' | 'done' | 'cancelled' | 'expired';
export function lineOf(trade: TradeInfo, me: string): Line {
  const { status, from } = trade;
  switch (status) {
    case 'open':
      return from.playerId === me ? 'waitAnswer' : 'answer';
    case 'answered': {
      const { mine, other } = sidesOf(trade, me);
      if (mine.confirmed) return 'waitNod';
      if (other.confirmed) return 'nodToo';
      return from.playerId === me ? 'nod' : 'look';
    }
    case 'waitingParent':
      return 'grownUp';
    default:
      return status;
  }
}

/** Whom this player may choose, by the rules of the own family. Whether the other family allows it, the server knows. */
export const partners = (safety: Pick<SafetySettings, 'trading'>, people: readonly Person[]): Person[] =>
  people.filter(({ family }) => tradesWith(safety, family ? 'family' : 'friend'));

/** The keeper level of everybody whom this phone knows. The one of a friend is 0 until both families have agreed. */
export const keepersOf = (
  ...people: readonly (readonly Pick<MemberInfo, 'playerId' | 'level'>[])[]
): ReadonlyMap<string, number> =>
  new Map(
    people
      .flat()
      .filter(({ level }) => level > 0)
      .map(({ playerId, level }) => [playerId, level]),
  );

/** With which level it begins in its new home, when that is less than now. null = it keeps its level, or nobody here can know. */
export function beginsAt(offer: OfferedCreature | null, keeperLevel: number | undefined): number | null {
  if (!offer || !keeperLevel) return null;
  const level = levelWith(keeperLevel, offer.level);
  return level < offer.level ? level : null;
}

const isOver = (trade: TradeInfo): boolean => myTurn(trade, '') === 'over';

/** Those of mine that lie on a table already. Nobody can lie on two. */
export const onTables = (trades: readonly TradeInfo[], me: string): ReadonlySet<string> =>
  new Set(trades.filter((trade) => !isOver(trade)).flatMap((trade) => sidesOf(trade, me).mine.offer?.uid ?? []));

/** Everybody who could move out: in the order of the album, the highest level first. Whoever is loved most is never among them. */
export function offers(player: PlayerState, content: GameContent, away: ReadonlySet<string>): Creature[] {
  const place = new Map(content.species.map(({ id }, i) => [id, i]));
  const at = ({ speciesId }: Creature): number => place.get(speciesId) ?? content.species.length;
  return Object.values(player.creatures)
    .filter((creature) => canTrade(player, creature) && !away.has(creature.uid))
    .sort((a, b) => at(a) - at(b) || b.level - a.level || a.uid.localeCompare(b.uid));
}

export interface Tables {
  /** Something is asked of this player. */
  mine: TradeInfo[];
  /** Somebody else decides. */
  running: TradeInfo[];
  over: TradeInfo[];
}
const PILE = {
  answer: 'mine',
  nod: 'mine',
  sign: 'mine',
  wait: 'running',
  grownUp: 'running',
  over: 'over',
} as const satisfies Record<Turn, keyof Tables>;
/**
 * The server sends the newest first, and that order stays. A "Not this time" is only told until something else has ended with the same
 * person: whoever shows one Brumigo after the other would find a page full of them.
 */
export function sortTrades(trades: readonly TradeInfo[], me: string, kids = NOBODY): Tables {
  const tables: Tables = { mine: [], running: [], over: [] };
  const told = new Set<string>();
  for (const trade of trades) {
    const pile = PILE[myTurn(trade, me, kids)];
    if (pile === 'over') {
      const { playerId } = sidesOf(trade, me).other;
      if (trade.status !== 'done' && told.has(playerId)) continue;
      told.add(playerId);
    }
    tables[pile].push(trade);
  }
  return tables;
}

/** A table as it stands now, at its old place in the list. A new one is the newest. */
export const laid = (trades: readonly TradeInfo[], now: TradeInfo): TradeInfo[] =>
  trades.some(({ id }) => id === now.id) ? trades.map((one) => (one.id === now.id ? now : one)) : [now, ...trades];

/** Whoever has just moved in with this player: of this species, by a trade, and not there before. */
export function movedIn(
  creatures: PlayerState['creatures'],
  before: ReadonlySet<string>,
  speciesId: string,
): string | null {
  const found = Object.values(creatures).find(
    (one) => one.origin === 'trade' && one.speciesId === speciesId && !before.has(one.uid),
  );
  return found?.uid ?? null;
}
