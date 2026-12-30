/** What a phone shows of a table with several players, and what a Cheer-Off has brought to this one. Pure. */
import type { GameContent, MatchDef, MatchEvent, PlayerState, RealmDef, StageDef, StageId } from '@game/core';
import { currentStage, goalMet, matchOpen, peekStage } from '@game/core';
import type { PartyStore, SessionStore } from '../../../contracts/state.ts';

/** guest = no account here, or the server does not know it any more. door = nobody sits yet. */
export type Phase = 'guest' | 'door' | 'table' | 'play' | 'end';
/** What this phone is showing of a Cheer-Off. over = the last beat has been seen. */
export type Showing = 'nothing' | 'runs' | 'over';

export function phaseOf(
  { status, problem }: Pick<SessionStore, 'status' | 'problem'>,
  { code, coop }: Pick<PartyStore, 'code' | 'coop'>,
  showing: Showing,
): Phase {
  if (status === 'guest' || problem === 'expired' || problem === 'suspended') return 'guest';
  // whoever reads the last card reads on, whatever the others open meanwhile
  if (showing === 'over') return 'end';
  if (!code) return 'door';
  return showing === 'runs' || coop?.match ? 'play' : 'table';
}

export interface CheerOffOf {
  realm: RealmDef;
  def: StageDef;
  match: MatchDef;
}
export function findStage(id: StageId, content: Pick<GameContent, 'realms'>): CheerOffOf | null {
  for (const realm of content.realms)
    for (const def of realm.stages) if (def.id === id && def.match) return { realm, def, match: def.match };
  return null;
}

/** Is this the Cheer-Off that the player could play alone right now? */
export const openAlone = (
  player: PlayerState,
  { realm, def }: Pick<CheerOffOf, 'realm' | 'def'>,
  content: GameContent,
) => currentStage(player, content)?.id === def.id && matchOpen(player, def, peekStage(player, realm, def));

function wonBefore(player: PlayerState, { realm, def }: CheerOffOf): boolean {
  const progress = peekStage(player, realm, def);
  return def.goals.some((goal, i) => goal.kind === 'match' && goalMet(def, progress, i));
}

/**
 * What the host can choose from: the postcard that was touched, then the own open one, then everything that was won before, the newest
 * first. The server allows the same ones.
 */
export function cheerOffsFor(player: PlayerState, content: GameContent, wished?: StageId): CheerOffOf[] {
  const all = [...content.realms]
    .sort((a, b) => a.order - b.order)
    .flatMap((realm) => realm.stages.flatMap((def) => (def.match ? [{ realm, def, match: def.match }] : [])));
  const own = all.filter((one) => openAlone(player, one, content));
  const won = all.filter((one) => !own.includes(one) && wonBefore(player, one)).reverse();
  const known = [...own, ...won];
  return [...known.filter(({ def }) => def.id === wished), ...known.filter(({ def }) => def.id !== wished)];
}

/**
 * Everybody cheers at the same time. show = what the own lane has done, and what concerns the whole table: it goes one after the other.
 * aside = what happens beside: it never stops the own ring or the own toys.
 */
export function split(events: readonly MatchEvent[], lane: number): { show: MatchEvent[]; aside: MatchEvent[] } {
  const concerns = (one: MatchEvent): boolean =>
    one.type === 'end' || one.type === 'foe.next' || (one.type === 'rest' && one.who === 'foe') || one.lane === lane;
  return { show: events.filter(concerns), aside: events.filter((one) => !concerns(one)) };
}

/** What a won Cheer-Off has brought to this player: the stage is done now, its guardian waits outside, or thanks for helping. */
export type Thanks = { kind: 'stage' | 'step' } | { kind: 'helped'; buttons: number };

/** null = the new player has not arrived yet, or nothing was won. */
export function thanksOf(
  before: PlayerState,
  now: PlayerState,
  { realm, def }: Pick<CheerOffOf, 'realm' | 'def'>,
): Thanks | null {
  const goal = def.goals.findIndex(({ kind }) => kind === 'match');
  const [was, is] = [peekStage(before, realm, def), peekStage(now, realm, def)];
  if (is.cleared && !was.cleared) return { kind: 'stage' };
  if (goal >= 0 && goalMet(def, is, goal) && !goalMet(def, was, goal)) return { kind: 'step' };
  if (now.stats.together <= before.stats.together) return null;
  // the table has thanked often enough today: then there are the words alone
  return { kind: 'helped', buttons: Math.max(0, now.wallet.buttons - before.wallet.buttons) };
}

/** open = nothing to say. looking = without a line for a moment. away = for so long that somebody may want to go home. */
export type Line = 'open' | 'looking' | 'away';
const LOOKING_MS = 2_000;
const AWAY_MS = 10_000;
/** A tunnel of a blink is nobody's business. */
export const lineAfter = (lostForMs: number): Line =>
  lostForMs >= AWAY_MS ? 'away' : lostForMs >= LOOKING_MS ? 'looking' : 'open';
