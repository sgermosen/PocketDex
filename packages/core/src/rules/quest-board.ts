/** Collecting the rewards of quests. Whoever forgets to collect gets them anyway when the board changes. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { allQuests, questDone } from '../quests.ts';
import type { QuestState } from '../state.ts';
import { legendTrail } from './trails.ts';

function collect(g: Engine, q: QuestState): void {
  const def = g.c.questById.get(q.id);
  need(def, 'notFound', 'Unknown quest');
  q.claimed = true;
  g.grant(def.rewards, `quest:${q.id}`);
  g.emit({ type: 'quest.claimed', id: q.id, grants: def.rewards });
  if (def.tier === 'family') legendTrail(g);
}

export function questClaim(g: Engine, cmd: CommandOf<'quest.claim'>): void {
  const q = allQuests(g.s).find((x) => x.id === cmd.id);
  need(q, 'notFound', 'This quest is not on the board');
  if (q.claimed) fail('alreadyClaimed', 'Already done');
  if (!questDone(q)) fail('notReady', 'Not finished yet');
  collect(g, q);
}

/** The bonus is for the three quests that everybody can do alone. The one for two is an extra. */
const dailyBonusReady = (g: Engine): boolean => {
  const main = g.s.quests.daily.filter((q) => g.c.questById.get(q.id)?.tier !== 'together');
  return main.length > 0 && main.every((q) => q.claimed);
};

function giveDailyBonus(g: Engine): void {
  g.s.quests.dailyBonusClaimed = true;
  const { buttons, thread } = BALANCE.reward.dailyBonus;
  g.wallet('buttons', buttons, 'dailyBonus');
  g.wallet('thread', thread, 'dailyBonus');
}

export function questDailyBonus(g: Engine): void {
  if (g.s.quests.dailyBonusClaimed) fail('alreadyClaimed', 'Already done');
  if (!dailyBonusReady(g)) fail('notReady', 'Finish the three quests first');
  giveDailyBonus(g);
}

/** Hands over what was finished but not collected, before a board is replaced. */
export function settleBoard(g: Engine, board: readonly QuestState[]): void {
  for (const q of board) if (!q.claimed && questDone(q) && g.c.questById.has(q.id)) collect(g, q);
}

export function settleDaily(g: Engine): void {
  settleBoard(g, g.s.quests.daily);
  if (!g.s.quests.dailyBonusClaimed && dailyBonusReady(g)) giveDailyBonus(g);
}
