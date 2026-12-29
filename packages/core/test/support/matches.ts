/** Cheer-Offs between made-up teams, and somebody who plays them to the end. */
import type { Match, MatchAction, MatchEvent, MatchSetup } from '../../src/index.ts';
import { autoAction, BALANCE, createMatch, playMatch } from '../../src/index.ts';
import { toy } from './toy-content.ts';

/** One lane for each team of the toy world, and guests by the names of their species. */
export const setupOf = (
  teams: string[][],
  foes: string[],
  more: { level?: number; foeLevel?: number; tough?: number; seed?: number } = {},
): MatchSetup => ({
  seed: more.seed ?? 1,
  lanes: teams.map((team, i) => ({
    playerId: `p${i}`,
    name: `P${i}`,
    snacks: BALANCE.match.snacks,
    team: team.map((speciesId, k) => ({ uid: `${i}-${k}`, speciesId, level: more.level ?? 5, hearts: 1 })),
  })),
  foes: foes.map((speciesId) => ({
    speciesId,
    level: more.foeLevel ?? 5,
    ...(more.tough ? { toughness: more.tough } : {}),
  })),
});

export interface Played {
  match: Match;
  actions: MatchAction[];
  events: MatchEvent[];
}

/** Plays on to the end, or only some moves, like people with this much rhythm (0-1). Every lane takes its turn. */
export function playOn(from: Match, skill: number, moves = Number.POSITIVE_INFINITY): Played {
  let match = from;
  const actions: MatchAction[] = [];
  const events: MatchEvent[] = [];
  for (let turn = 0; match.status === 'running' && turn < moves; turn++) {
    const lane = [...match.lanes.keys()]
      .map((i) => (i + turn) % match.lanes.length)
      .find((i) => match.lanes[i]!.phase !== 'out')!;
    const action = autoAction(match, lane, skill)!;
    const step = playMatch(match, action)!;
    actions.push(action);
    events.push(...step.events);
    match = step.match;
  }
  return { match, actions, events };
}

export const playOut = (setup: MatchSetup, skill: number): Played => playOn(createMatch(setup, toy), skill);
