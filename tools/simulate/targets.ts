/** The targets of docs/GAME_DESIGN.md, section 16, and whether they are met. */
import { DRY_TWIN, FREE_TWIN, LONG_ROADS } from '../../packages/content/test/family/index.ts';
import type { Played } from './family-worker.ts';
import {
  buttonsLeft,
  dayOf,
  firstTry,
  longestStage,
  median,
  metMore,
  mostTries,
  percent,
  share,
  show,
  spread,
  stronger,
  walks,
} from './numbers.ts';

export interface Target {
  measure: string;
  target: string;
  result: string;
  met: boolean;
}

export interface Report {
  families: readonly Played[];
  /** Families that pay and the free ones they are compared with: more of them, for at least 30 days. */
  twins: readonly Played[];
  /** Children who go out every day until everything is free. */
  roads: readonly Played[];
  days: number;
  globes: readonly string[];
  /** Album pages without a free way to them. */
  lostPages: readonly string[];
}

/** docs/legal/SAFETY_CONCEPT.md, 2: whoever walks little, or not at all, plays fully. */
const GENTLE_LONGER = 4 / 3;
/** A child of four hears "not yet" twice at the same Cheer-Off, not more often. */
const LITTLE_TRIES = 3;
/** A wall is something that no average shows: a week at the same stage, or a guest that never listens. */
const WALL = { outings: 3, tries: 5 } as const;

const within = (n: number, low: number, high: number): boolean => n >= low && n <= high;

export function targets({ families, twins, roads, days, globes, lostPages }: Report): Target[] {
  const of = (habit: string): Played[] => families.filter((f) => f.habit === habit);
  const usual = of('three');
  const between = (measure: string, list: readonly number[], low: number, high: number): Target => ({
    measure,
    target: `${low}-${high}`,
    result: spread(list),
    met: within(median(list), low, high),
  });

  const firstGlow = usual.map((f) => f.diary.firstGlowUp ?? Number.POSITIVE_INFINITY);
  const inTime = firstGlow.filter((n) => within(n, 2, 3)).length / firstGlow.length;
  const left = buttonsLeft(usual, days);
  const tries = firstTry(usual);
  const [usualDays, gentleDays] = [usual, of('gentle')].map((list) => median(dayOf(list, globes[0]!))) as [
    number,
    number,
  ];
  const [littleTries, littleMost] = [firstTry(of('little')), mostTries(of('little')).value];

  const all = (habit: string): Played[] => twins.filter((f) => f.habit === habit);
  const payers = Object.entries(FREE_TWIN).map(([habit, twin]) => ({
    habit,
    met: metMore(all(habit), all(twin), 30),
    strength: stronger(all(habit), all(DRY_TWIN), 30),
  }));
  const most = (part: 'met' | 'strength') => payers.reduce((a, b) => (b[part] > a[part] ? b : a));
  const [mostMet, strongest] = [most('met'), most('strength')];

  const finished = roads.filter((f) => globes.every((g) => f.diary.globes[g]));
  const longest = LONG_ROADS.map(({ id }) => longestStage(roads.filter((f) => f.habit === id))).reduce((a, b) =>
    b.value > a.value ? b : a,
  );
  const stubborn = mostTries(roads);
  const noWall = longest.value <= WALL.outings && stubborn.value <= WALL.tries;
  const lastDay = roads.map((f) => Math.max(...dayOf([f], globes.at(-1)!)));

  return [
    between(
      'Creatures per 25-minute outing of 1.2 km',
      walks(usual).map((o) => o.helped),
      5,
      8,
    ),
    between(
      'New album pages in week 1',
      usual.map((f) => f.diary.pages[7] ?? 0),
      14,
      20,
    ),
    between('Days for globe 1, three outings a week', dayOf(usual, globes[0]!), 18, 26),
    {
      measure: 'First Glow-Up',
      target: 'outing 2 or 3',
      result: `${show(median(firstGlow))}  (${share(inTime)} of the families in time)`,
      met: within(median(firstGlow), 2, 3) && inTime >= 0.75,
    },
    {
      measure: 'Buttons left after a typical week',
      target: '10-25 % of income',
      result: share(left),
      met: within(left, 0.1, 0.25),
    },
    {
      measure: 'Cheer-Offs won at the first try',
      target: 'at least 85 %',
      result: share(tries),
      met: tries >= 0.85,
    },
    {
      measure: 'Gentle mode, days for globe 1',
      target: 'at most a third more than on foot',
      result: `${show(gentleDays)} instead of ${show(usualDays)}  (${percent(gentleDays / usualDays - 1)})`,
      met: gentleDays <= usualDays * GENTLE_LONGER,
    },
    {
      measure: 'A four-year-old, Cheer-Offs won at the first try',
      target: `at least 75 %, never more than ${LITTLE_TRIES} tries`,
      result: `${share(littleTries)}, at most ${littleMost} tries`,
      met: littleTries >= 0.75 && littleMost <= LITTLE_TRIES,
    },
    {
      measure: `A free player finishes all ${globes.length} globes`,
      target: 'yes',
      result: `${finished.length} of ${roads.length} children, last one on day ${show(Math.max(...lastDay))} of daily walks`,
      met: roads.length > 0 && finished.length === roads.length,
    },
    {
      measure: 'No wall on the way: outings for a stage, tries for a guest',
      target: `at most ${WALL.outings} for the middle child, never more than ${WALL.tries} tries`,
      result: `${show(longest.value)} (${longest.stage}), ${stubborn.value} tries (${stubborn.stage})`,
      met: noWall,
    },
    {
      measure: 'Album pages that need money',
      target: '0',
      result: lostPages.length ? `${lostPages.length}: ${lostPages.slice(0, 5).join(', ')}` : '0',
      met: !lostPages.length,
    },
    {
      measure: 'Paying family after 30 days, encounters: same days and weather',
      target: 'at most +10 %',
      result: `${percent(mostMet.met)}  (${mostMet.habit})`,
      met: mostMet.met <= 0.1,
    },
    {
      measure: 'Paying family after 30 days, team: same days, dry weather',
      target: '0 %, up to +3 % is luck',
      result: `${percent(strongest.strength)}  (${strongest.habit})`,
      met: strongest.strength <= 0.03,
    },
  ];
}
