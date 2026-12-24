/** Globes, their stages and the Cheer-Offs in them. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { StageDef } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { matchFlag } from '../flags.ts';
import { matchSeed, replayMatch, soloSetup } from '../match.ts';
import { questDone } from '../quests.ts';
import { currentStage, matchOpen, stageProgress } from '../saga.ts';
import { finite, realmOf } from './guards.ts';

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
  const result = replayMatch(soloSetup(s, def.match, def.id), actions, c);
  // the next try gets another seed, whether this one was won or lost
  const key = matchFlag(def.id);
  s.flags[key] = (s.flags[key] ?? 0) + 1;
  matchDone(g, def, result.status === 'won', false);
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

/** What the others in the family did for the weekly quest. A number that belongs to another week is old news. */
export function sysFamily(g: Engine, cmd: CommandOf<'sys.family'>): void {
  const others = Math.max(0, Math.floor(finite(cmd.others, 'others')));
  if (g.s.quests.weekKey !== cmd.weekKey) return;
  for (const q of g.s.quests.weekly) {
    const before = questDone(q);
    q.others = others;
    if (!before && !q.claimed && questDone(q)) g.events.push({ type: 'quest.done', id: q.id });
  }
}
