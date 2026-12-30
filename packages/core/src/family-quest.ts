/** Several phones, one family quest. The server asks this after a member has played and sends the answers to everybody. */

import type { FamilyQuestInfo } from './api.ts';
import { BALANCE } from './balance.ts';
import type { CommandOf } from './commands.ts';
import type { GameContent } from './content-types.ts';
import { targetOf } from './objectives.ts';
import { familyQuest, questDone } from './quests.ts';
import type { PlayerState, QuestBoard, QuestState } from './state.ts';

/** All that a member has to say about the quest of the family. */
type Member = Pick<PlayerState, 'quests'>;

interface Jar {
  /** The quest on the board of each member; undefined for somebody who has another one. */
  quests: Array<QuestState | undefined>;
  /** What each of them did for it. */
  shares: number[];
  full: boolean;
}

const sum = (values: readonly number[]): number => values.reduce((a, b) => a + b, 0);
const seesItFull = (q: QuestState): boolean => q.claimed || questDone(q);

/** The family works on the quest of whoever is furthest. Somebody who has never played has none and follows the others. */
const furthest = (members: readonly Member[]): QuestBoard | undefined =>
  members
    .map((m) => m.quests)
    .filter((board) => board.family.length > 0)
    .sort((a, b) => b.familyNumber - a.familyNumber || b.familyWeek.localeCompare(a.familyWeek))[0];

/**
 * Everything that was done for one quest. The number alone does not say which one that is: after a release with more
 * family quests it can mean another one, and metres must never fill a jar of Brumigos.
 */
function jarOf(members: readonly Member[], number: number, id: string): Jar {
  const quests = members.map(({ quests: board }) =>
    board.familyNumber === number ? board.family.find((q) => q.id === id) : undefined,
  );
  const shares = quests.map((q) => q?.progress ?? 0);
  const full = quests.some((q) => q && (seesItFull(q) || sum(shares) >= targetOf(q.objective)));
  return { quests, shares, full };
}

/** What the others did, for the member at this place of the list. */
function othersFor({ shares, full }: Jar, place: number, goal: number): number {
  const others = Math.floor(sum(shares.filter((_, i) => i !== place)));
  // full for one is full for all: metres have fractions, so two phones could see the two sides of the goal
  return full ? Math.max(others, Math.ceil(goal - shares[place]!)) : others;
}

/** News is a whole save for a phone, so small steps wait for each other, but never the one that makes the jar full. */
function isNews({ objective, progress, others: told = 0 }: QuestState, others: number): boolean {
  const goal = targetOf(objective);
  const step = Math.max(1, goal * BALANCE.quests.familyStep);
  // it is less when somebody has left: nobody should count on a jar that is fuller than it is
  return others < told || others >= told + step || (others > told && progress + others >= goal);
}

/**
 * Everybody gets the sum of what the others did for the quest of the family. One answer per member, in the same order;
 * null when there is nothing new to say.
 * @param content Knows which quest somebody gets who has another one now. Without it: the one of whoever is furthest.
 */
export function familyNews(members: readonly Member[], content?: GameContent): Array<CommandOf<'sys.family'> | null> {
  const ahead = furthest(members);
  if (!ahead) return members.map(() => null);
  const { familyNumber: number, familyWeek: week } = ahead;
  return members.map(({ quests: board }, i) => {
    const here = board.familyNumber === number;
    const own = here ? board.family[0] : undefined;
    const quest = own ?? (content ? familyQuest(content, number) : ahead.family[0]);
    // told before, and still without one: the content has no quest for this number
    if (!quest || (here && !own && board.familyWeek === week)) return null;
    // a full jar stays full, also when somebody leaves the family and takes the own share along
    const others =
      own && seesItFull(own)
        ? (own.others ?? 0)
        : othersFor(jarOf(members, number, quest.id), i, targetOf(quest.objective));
    const tell = !own || board.familyWeek !== week || isNews(own, others);
    return tell ? { type: 'sys.family', number, week, others } : null;
  });
}

/**
 * The quest of the family for somebody who looks at everybody at once. The members keep the order in which they come:
 * nobody is first here, and nobody last. null: there is none, or the content does not know it any more.
 */
export function familyQuestInfo(
  members: ReadonlyArray<Member & { id: string }>,
  content: GameContent,
): FamilyQuestInfo | null {
  const ahead = furthest(members);
  const quest = ahead?.family[0];
  const def = quest && content.questById.get(quest.id);
  if (!ahead || !quest || !def) return null;
  const { quests, shares, full } = jarOf(members, ahead.familyNumber, quest.id);
  const fullest = Math.max(sum(shares), ...quests.map((q) => (q ? q.progress + (q.others ?? 0) : 0)));
  return {
    weekKey: ahead.familyWeek,
    title: def.title,
    text: def.text,
    objective: quest.objective,
    progress: full ? targetOf(quest.objective) : Math.floor(fullest),
    byMember: Object.fromEntries(members.map(({ id }, i) => [id, Math.floor(shares[i]!)])),
    rewards: def.rewards,
    claimedBy: members.filter((_, i) => quests[i]?.claimed).map(({ id }) => id),
  };
}
