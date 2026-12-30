/** Putting quests up and collecting their rewards. Whoever forgets to collect gets them anyway when the board changes. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { Grant } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { targetOf } from '../objectives.ts';
import { allQuests, familyBoard, OWN_TIERS, questDone, walkQuests } from '../quests.ts';
import type { QuestState } from '../state.ts';
import { finite } from './guards.ts';
import { legendTrail } from './trails.ts';

/** One stitch on the button card. A full card pays the bonus and starts again: no day, no deadline. */
function stitch(g: Engine): Grant[] {
  const board = g.s.quests;
  board.stitches++;
  if (board.stitches < BALANCE.quests.stitchesPerCard) return [];
  board.stitches = 0;
  const { buttons, thread } = BALANCE.reward.buttonCard;
  const bonus: Grant[] = [
    { type: 'buttons', amount: buttons },
    { type: 'thread', amount: thread },
  ];
  g.grant(bonus, 'buttonCard');
  return bonus;
}

function collect(g: Engine, q: QuestState): void {
  const def = g.c.questById.get(q.id);
  need(def, 'notFound', 'Unknown quest');
  q.claimed = true;
  // operators make a festival for the newest version, and older ones hear of it as well. A refusal would stay for good:
  // before every command, the board of a festival that is over is settled first
  g.grant(def.rewards, `quest:${q.id}`, q.bound, true);
  const bonus = OWN_TIERS.some((tier) => tier === def.tier) ? stitch(g) : [];
  g.emit({ type: 'quest.claimed', id: q.id, grants: def.rewards, ...(bonus.length ? { bonus } : {}) });
  if (def.tier === 'family') legendTrail(g, q.bound);
}

export function questClaim(g: Engine, cmd: CommandOf<'quest.claim'>): void {
  const q = allQuests(g.s).find((x) => x.id === cmd.id);
  need(q, 'notFound', 'This quest is not on the board');
  if (q.claimed) fail('alreadyClaimed', 'Already done');
  if (!questDone(q)) fail('notReady', 'Not finished yet');
  collect(g, q);
}

/** Hands over what was finished but not collected, before a board is replaced. */
export function settleBoard(g: Engine, board: readonly QuestState[]): void {
  for (const q of board) if (!q.claimed && questDone(q) && g.c.questById.has(q.id)) collect(g, q);
}

/** Fresh quests for the places that are free. They come with a walk, and once for a new player. */
export function putUpQuests(g: Engine, without?: string): void {
  const { quests, day } = g.s;
  settleBoard(g, quests.walk);
  quests.walk = walkQuests(g.c, g.s, day.dayKey, without);
  quests.page++;
}

/** "Something else, please." */
export function questSwap(g: Engine, cmd: CommandOf<'quest.swap'>): void {
  const q = g.s.quests.walk.find((x) => x.id === cmd.id);
  need(q, 'notFound', 'This quest cannot be swapped');
  if (q.claimed || questDone(q)) fail('alreadyClaimed', 'This one is done');
  g.useDaily('quest.swap', BALANCE.limits.questSwapsPerDay);
  putUpQuests(g, q.id);
}

function showFamilyQuest(g: Engine, number: number, week: string): void {
  const board = g.s.quests;
  settleBoard(g, board.family);
  board.familyNumber = number;
  board.familyWeek = week;
  board.family = familyBoard(g.c, number);
}

/** Once a week the family gets a new quest, if the old one is done. Otherwise the old one simply stays. */
export function nextFamilyQuest(g: Engine, week: string): void {
  const { family, familyNumber, familyWeek } = g.s.quests;
  const old = family.find((q) => g.c.questById.has(q.id));
  if (!old) return showFamilyQuest(g, familyNumber, week);
  // Somebody in the family can be where it is still last week, or bring what was played last week without a network:
  // no reason for one more quest. A guest is alone, and may have put the clock right
  const isNext = g.s.guest ? week !== familyWeek : week > familyWeek;
  if (isNext && (old.claimed || questDone(old))) showFamilyQuest(g, familyNumber + 1, week);
}

/** What the server knows about the family quest: which one it is and how much the others have done. See familyNews(). */
export function sysFamily(g: Engine, cmd: CommandOf<'sys.family'>): void {
  const others = Math.max(0, Math.floor(finite(cmd.others, 'others')));
  const board = g.s.quests;
  if (!Number.isInteger(cmd.number) || cmd.number < 0) fail('invalid', 'Unknown family quest');
  // A family only goes on when the jar was full, in a later week. A phone that had no network brings the last walk and
  // the next week at once, and then nobody else ever heard that it was. In the same week it is somebody who came to the
  // family and has begun alone
  const wasFull = cmd.number > board.familyNumber && cmd.week > board.familyWeek;
  if (wasFull) for (const q of board.family) q.others = targetOf(q.objective);
  if (cmd.number !== board.familyNumber || !board.family.length) showFamilyQuest(g, cmd.number, cmd.week);
  board.familyWeek = cmd.week;
  for (const q of board.family) {
    const before = questDone(q);
    q.others = others;
    if (!before && !q.claimed && questDone(q)) g.events.push({ type: 'quest.done', id: q.id });
  }
}
