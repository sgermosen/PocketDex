/** What a median hides: an outing in which nobody was helped, a day without anything new, a week without a new page. */
import type { Played } from './family-worker.ts';
import { quantile, show } from './numbers.ts';

type Diary = Played['diary'];

/** From here on an album may be so full that a week brings nobody new. */
const FULL_ALBUM_DAY = 40;

const trips = (d: Diary) => d.outings.filter((o) => o.kind !== 'visit');
const numbersIn = (...lists: ReadonlyArray<Record<string, number>>): Set<number> =>
  new Set(lists.flatMap((list) => Object.values(list)));

/** Outings in which nobody was helped. */
export const lonely = (d: Diary): number => trips(d).filter((o) => !o.helped).length;

/** Outings of the first week without a new page, a new stage or a quest that was done for the first time. */
export function nothingNew(d: Diary): number {
  const reached = numbersIn(d.stages, d.quests);
  return trips(d).filter((o, i) => o.day <= 7 && !o.newPages && !reached.has(i + 1)).length;
}

/** Whole weeks before day 40 that end with the same album as they began. */
export const weeksWithoutPage = (d: Diary): number =>
  Array.from({ length: Math.floor(FULL_ALBUM_DAY / 7) }, (_, week) => week * 7).filter(
    (from) => d.pages[from + 7] !== undefined && d.pages[from + 7] === (d.pages[from] ?? 0),
  ).length;

/** "3 of 20, up to 2 times": how many of the families know such a day, and how often the unluckiest one has it. */
function known(families: readonly Played[], count: (d: Diary) => number): string {
  const times = families.map((f) => count(f.diary));
  const some = times.filter(Boolean).length;
  const most = Math.max(...times);
  return some ? `${some} of ${times.length}, ${most > 1 ? `up to ${most} times` : 'once'}` : 'nobody';
}

export const QUIET_HEAD = [
  'Nobody helped in an outing',
  'Nothing new, week 1',
  'A week without a page',
  'Fewest helped',
];
export const quietRow = (families: readonly Played[]): string[] => [
  known(families, lonely),
  known(families, nothingNew),
  known(families, weeksWithoutPage),
  show(
    quantile(
      families.flatMap((f) => trips(f.diary).map((o) => o.helped)),
      0,
    ),
  ),
];
