/** What the rules have answered to a finished Cheer-Off, as the last card needs it. Pure. */
import type { GameContent, GameEvent, PlayerState, StageDef } from '@game/core';
import { heartProgress, heartsOf } from '@game/core';
import type { Outcome } from './EndCard.tsx';
import type { Friend } from './people.ts';
import { friendOf } from './people.ts';
import { whoWouldHelp } from './solo.ts';

/** 2.4 = two hearts and a bit. */
export function heartsNow(player: PlayerState, uid: string): number {
  const love = player.creatures[uid]?.love ?? 0;
  const hearts = heartsOf(love);
  const part = heartProgress(love);
  return part >= 1 ? hearts : hearts + part;
}

export function outcomeOf(
  events: readonly GameEvent[],
  player: PlayerState,
  def: StageDef,
  { team, hearts }: { team: readonly Friend[]; hearts: readonly number[] },
  content: GameContent,
): Outcome {
  const won = events.some((one) => one.type === 'match.result' && one.won);
  const helper = won || !def.match ? null : whoWouldHelp(player, def.match, content);
  const last = won ? content.speciesById.get(def.match?.foes.at(-1)?.speciesId ?? '') : undefined;
  return {
    won,
    team: team.map((one, i) => ({ ...one, before: hearts[i] ?? 0, after: heartsNow(player, one.uid) })),
    grants: events.flatMap((one) => (one.type === 'stage.cleared' && one.stage === def.id ? one.grants : [])),
    guardian: (def.match?.guardian && last) || null,
    guest: (!def.match?.guardian && last) || null,
    helper: helper ? friendOf(helper, player, content) : null,
  };
}

/** The same with the names of today: somebody may change the language while the card is open. */
export function spoken(outcome: Outcome, player: PlayerState, content: GameContent): Outcome {
  const { team, guardian, guest, helper } = outcome;
  return {
    ...outcome,
    team: team.map((one) => ({ ...one, ...friendOf(one.uid, player, content) })),
    guardian: (guardian && content.speciesById.get(guardian.id)) ?? null,
    guest: (guest && content.speciesById.get(guest.id)) ?? null,
    helper: helper && friendOf(helper.uid, player, content),
  };
}
