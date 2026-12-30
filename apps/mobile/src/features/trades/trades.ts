/** Whose turn it is at a table where two people trade, and who may lie on it. Nothing here knows React. */
import type { Creature, GameContent, OfferedCreature, PlayerState, SafetySettings, TradeInfo } from '@game/core';
import { canTrade, tradesWith } from '@game/core';
import type { Person } from '../../state/people-of.ts';

/** show = nobody lies on the table yet; grownUp = both have nodded; over = done, taken back or gone to sleep. */
export type Turn = 'show' | 'answer' | 'nod' | 'wait' | 'grownUp' | 'over';

/** One side of the table. The one who was asked has shown nobody yet. */
export type Side = TradeInfo['to'];
export const sidesOf = ({ from, to }: TradeInfo, me: string): { mine: Side; other: Side } =>
  from.playerId === me ? { mine: from, other: to } : { mine: to, other: from };

/** What this player can do next. null = a trade that begins right now. */
export function myTurn(trade: TradeInfo | null, me: string): Turn {
  if (!trade) return 'show';
  switch (trade.status) {
    case 'open':
      return trade.to.playerId === me ? 'answer' : 'wait';
    case 'answered':
      return sidesOf(trade, me).mine.confirmed ? 'wait' : 'nod';
    case 'waitingParent':
      return 'grownUp';
    default:
      return 'over';
  }
}

/** The four lights above the table, in their order. */
export const STEPS = ['show', 'answer', 'nod', 'grownUp'] as const;
export type Light = 'on' | 'now' | 'off';
const REACHED: Partial<Record<TradeInfo['status'], number>> = { open: 1, answered: 2, waitingParent: 3, done: 4 };
/** Whoever took it back or fell asleep leaves a dark table: nothing says how far it had come. */
export function lights(trade: TradeInfo | null): Light[] {
  const reached = trade ? REACHED[trade.status] : 0;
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
/** The server sends the newest first, and that order stays. */
export function sortTrades(trades: readonly TradeInfo[], me: string): Tables {
  const tables: Tables = { mine: [], running: [], over: [] };
  for (const trade of trades) {
    const turn = myTurn(trade, me);
    tables[turn === 'over' ? 'over' : turn === 'answer' || turn === 'nod' ? 'mine' : 'running'].push(trade);
  }
  return tables;
}

/** A table as it stands now, at its old place in the list. A new one is the newest. */
export const laid = (trades: readonly TradeInfo[], now: TradeInfo): TradeInfo[] =>
  trades.some(({ id }) => id === now.id) ? trades.map((one) => (one.id === now.id ? now : one)) : [now, ...trades];

/** Is it still the one that was looked at? A nod is for exactly this one. */
export const isSame = (a: OfferedCreature | null, b: OfferedCreature | null): boolean => a?.uid === b?.uid;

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
