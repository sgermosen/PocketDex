/**
 * One family against the guests of a stage. Pure: the rules of @game/core decide everything, this module only keeps the moves for the
 * command at the end, and says who could sit on the chairs.
 */
import type {
  Command,
  GameContent,
  Match,
  MatchAction,
  MatchDef,
  MatchEvent,
  MatchSetup,
  PlayerState,
  StageDef,
  StageId,
} from '@game/core';
import { BALANCE, charmEffect, createMatch, playMatch, soloSetup, suggestTeam } from '@game/core';

/** Alone there is only one side of the table. */
const LANE = 0;

type WithoutLane<A> = A extends MatchAction ? Omit<A, 'lane'> : never;
/** What somebody does. Which side of the table it was, the screen knows. */
export type Move = WithoutLane<MatchAction>;

export interface Solo {
  stage: StageId;
  setup: MatchSetup;
  /** The hearts of the team at the beginning: somebody may win one by walking while they cheer. */
  hearts: number[];
  match: Match;
  moves: MatchAction[];
}

/** null = nobody to cheer with, or nobody to cheer for. */
export function begin(player: PlayerState, stage: StageDef, content: GameContent): Solo | null {
  if (!stage.match) return null;
  const setup = soloSetup(player, stage.match, stage.id);
  const team = setup.lanes[LANE]!.team;
  if (!team.length) return null;
  return {
    stage: stage.id,
    setup,
    hearts: team.map(({ hearts }) => hearts),
    match: createMatch(setup, content),
    moves: [],
  };
}

/** null = not possible now, for example the second touch of a quick finger. That is no mistake. */
export function move(solo: Solo, one: Move): { solo: Solo; events: MatchEvent[] } | null {
  const action = { ...one, lane: LANE } as MatchAction;
  const step = playMatch(solo.match, action);
  return step && { solo: { ...solo, match: step.match, moves: [...solo.moves, action] }, events: step.events };
}

export const report = ({ stage, setup, moves, hearts }: Solo): Extract<Command, { type: 'match.finish' }> => ({
  type: 'match.finish',
  stage,
  seed: setup.seed,
  actions: moves,
  hearts,
});

/** Everybody, whoever fits best first. Wick always names three at a time, so he is asked again about the rest. */
export function byFit(player: PlayerState, def: MatchDef, content: GameContent): string[] {
  const left = { ...player.creatures };
  const order: string[] = [];
  for (;;) {
    const next = suggestTeam({ ...player, creatures: left }, def, content);
    if (!next.length) return order;
    order.push(...next);
    for (const uid of next) delete left[uid];
  }
}

/** Is there somebody for whom this friend is just right, or at whom it only makes grumble? For the sign on its picture. */
export type Fit = 'soft' | 'prickly' | 'plain';
export function fitOf(speciesId: string, def: MatchDef, content: GameContent): Fit {
  const by = content.speciesById.get(speciesId)?.element;
  const effects = def.foes.flatMap((foe) => {
    const target = content.speciesById.get(foe.speciesId)?.element;
    return by && target ? [charmEffect(by, target)] : [];
  });
  return effects.includes('soft') ? 'soft' : effects.includes('prickly') ? 'prickly' : 'plain';
}

/** The first of them who is a soft spot of somebody over there, for the sentence of Wick. */
export function justRight(
  team: readonly string[],
  player: PlayerState,
  def: MatchDef,
  content: GameContent,
): { uid: string; guest: string } | null {
  for (const uid of team) {
    const by = content.speciesById.get(player.creatures[uid]?.speciesId ?? '')?.element;
    const guest = def.foes.find((foe) => {
      const target = content.speciesById.get(foe.speciesId)?.element;
      return by && target && charmEffect(by, target) === 'soft';
    });
    if (guest) return { uid, guest: guest.speciesId };
  }
  return null;
}

/** Whom Wick would take and who was not there. null = the best ones have been there already. */
export const whoWouldHelp = (player: PlayerState, def: MatchDef, content: GameContent): string | null =>
  suggestTeam(player, def, content).find((uid) => !player.team.includes(uid)) ?? null;

/** Somebody sits down: on a free chair, otherwise in the place of the last one whom Wick would not have taken. */
export function sitDown(team: readonly string[], helper: string, wise: readonly string[]): string[] {
  if (team.includes(helper)) return [...team];
  if (team.length < BALANCE.creature.teamSize) return [...team, helper];
  const gets = team.findLastIndex((uid) => !wise.includes(uid));
  const up = gets < 0 ? team.length - 1 : gets;
  return team.map((uid, i) => (i === up ? helper : uid));
}
