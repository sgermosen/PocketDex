/** Globes, their stages and the Cheer-Offs in them. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { StageDef } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { matchFlag } from '../flags.ts';
import { matchSeed, replayMatch, soloSetup } from '../match.ts';
import type { MatchSetup } from '../match-types.ts';
import { currentStage, matchOpen, stageProgress } from '../saga.ts';
import { realmOf } from './guards.ts';

type Team = MatchSetup['lanes'][number]['team'];

export function stageBonus(g: Engine, cmd: CommandOf<'stage.bonus'>): void {
  const realm = g.c.realms.find((r) => r.stages.some((x) => x.id === cmd.stage));
  need(realm, 'notFound', 'Unknown stage');
  const def = realm.stages.find((x) => x.id === cmd.stage)!;
  const p = g.s.realms[realm.id]?.stages[def.id];
  need(p, 'notReady', 'Not there yet');
  if (p.bonusClaimed) fail('alreadyClaimed', 'Already done');
  if (p.stars < 3) fail('notReady', 'Collect all three stars first');
  p.bonusClaimed = true;
  g.grant(def.bonusRewards ?? [{ type: 'thread', amount: BALANCE.reward.stageBonusThread }], `stageBonus:${def.id}`);
}

export function realmSelect(g: Engine, cmd: CommandOf<'realm.select'>): void {
  if (!realmOf(g, cmd.realm).unlocked) fail('locked', 'This globe is still sleeping');
  if (g.s.encounter) fail('busy', 'First say goodbye to the Brumigo');
  if (g.s.realm === cmd.realm) return;
  g.s.realm = cmd.realm;
  g.emit({ type: 'realm.selected', realm: cmd.realm });
}

export function realmIntroSeen(g: Engine, cmd: CommandOf<'realm.introSeen'>): void {
  realmOf(g, cmd.realm).introSeen = true;
}

export function matchFinish(g: Engine, cmd: CommandOf<'match.finish'>): void {
  const { s, c } = g;
  const def = currentStage(s, c);
  need(def, 'notReady', 'No stage is open');
  if (def.id !== cmd.stage || !def.match) return fail('notReady', 'This Cheer-Off is not open');
  if (!matchOpen(s, def, stageProgress(s.realms[s.realm]!, def))) fail('notReady', 'Finish the other goals first');
  if (!s.team.length) fail('invalid', 'Choose your team first');
  if (cmd.seed !== matchSeed(s, def.id)) fail('invalid', 'This match is out of date');
  const { actions } = cmd;
  if (!Array.isArray(actions) || actions.length > BALANCE.match.maxActions || actions.some((a) => !a)) {
    fail('invalid', 'Not a list of moves');
  }
  const setup = soloSetup(s, def.match, def.id);
  const lane = setup.lanes[0]!;
  if (cmd.hearts !== undefined) lane.team = asItBegan(lane.team, cmd.hearts);
  const result = replayMatch(setup, actions, c);
  // the next try gets another seed, whether this one was won or lost
  const key = matchFlag(def.id);
  s.flags[key] = (s.flags[key] ?? 0) + 1;
  matchDone(g, def, result.status === 'won', false);
}

/**
 * The team as it was when the Cheer-Off began. A heart that somebody won by walking since then would make a guest rest
 * one cheer earlier: the recorded moves would not fit any more, and what was won on the screen would be lost here.
 * Fewer hearts than friends are fine: whoever joins sits down on a free chair, at the end, and was not there yet.
 * Nobody gains anything by lying, because it only makes the team weaker.
 */
function asItBegan(team: Team, hearts: readonly number[]): Team {
  const most = BALANCE.creature.hearts.length;
  if (!Array.isArray(hearts) || !hearts.length || hearts.length > team.length) {
    return fail('invalid', 'Not the hearts of this team');
  }
  return Array.from(hearts, (had: number, i) => {
    if (!Number.isInteger(had) || had < 0 || had > most) fail('invalid', `Hearts are whole numbers from 0 to ${most}`);
    return { ...team[i]!, hearts: Math.min(had, team[i]!.hearts) };
  });
}

function matchDone(g: Engine, def: StageDef, won: boolean, together: boolean): void {
  const { s } = g;
  if (won) {
    s.stats.matchesWon++;
    for (const uid of s.team) g.love(uid, BALANCE.creature.loveMatch);
    const boss = def.match?.guardian ? def.match.foes.at(-1) : undefined;
    if (boss) {
      const mistShare = BALANCE.purify.guardianMist;
      g.personal({ speciesId: boss.speciesId, kind: 'stage', ring: 2, stay: 'waiting', mistShare, stageId: def.id });
    }
  }
  g.emit({ type: 'match.result', stage: def.id, won });
  if (!together) return;
  s.stats.together++;
  g.emit({ type: 'together', what: 'match' });
}

/** A family Cheer-Off that the server ran and the family won. */
export function sysMatch(g: Engine, cmd: CommandOf<'sys.match'>): void {
  const { s, c } = g;
  const def = currentStage(s, c);
  if (def?.match && def.id === cmd.stage && matchOpen(s, def, stageProgress(s.realms[s.realm]!, def))) {
    return matchDone(g, def, true, true);
  }
  // helping with somebody else's stage is thanked too
  s.stats.together++;
  if (g.allowed('helped', BALANCE.limits.togetherPerDay)) g.wallet('buttons', BALANCE.reward.helpedButtons, 'helped');
  g.emit({ type: 'together', what: 'match' });
}
