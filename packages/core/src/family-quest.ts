/** Several phones, one family quest. The server asks this after a member has played and sends the answers to everybody. */

import type { CommandOf } from './commands.ts';
import type { PlayerState } from './state.ts';

/**
 * The family works on the quest of the member who is furthest. Everybody gets the sum of what the others did for it.
 * One answer per member, in the same order; null when the member knows it already.
 */
export function familyNews(members: readonly PlayerState[]): Array<CommandOf<'sys.family'> | null> {
  const boards = members.map((m) => m.quests);
  const ahead = boards.reduce<(typeof boards)[number] | null>(
    (a, b) => (a && a.familyNumber >= b.familyNumber ? a : b),
    null,
  );
  if (!ahead) return [];
  const { familyNumber: number, familyWeek: week } = ahead;
  const shares = boards.map((b) => (b.familyNumber === number ? b.family.reduce((sum, q) => sum + q.progress, 0) : 0));
  const all = shares.reduce((a, b) => a + b, 0);
  return boards.map((b, i) => {
    const others = Math.floor(all - shares[i]!);
    const known =
      b.familyNumber === number && b.familyWeek === week && b.family.every((q) => (q.others ?? 0) === others);
    return known ? null : { type: 'sys.family', number, week, others };
  });
}
