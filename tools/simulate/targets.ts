/** The targets of docs/GAME_DESIGN.md, section 16, and whether they are met. */
import { DRY_TWIN, FREE_TWIN } from '../../packages/content/test/family/index.ts';
import type { Played } from './family-worker.ts';
import { buttonsLeft, dayOf, firstTry, median, metMore, percent, quantile, stronger, walks } from './numbers.ts';

export interface Target {
  measure: string;
  target: string;
  result: string;
  met: boolean;
}

export interface Report {
  families: readonly Played[];
  /** Children who go out every day until everything is free. */
  roads: readonly Played[];
  days: number;
  globes: readonly string[];
  /** Album pages without a free way to them. */
  lostPages: readonly string[];
}

const round = (n: number, digits = 0): string => (Number.isFinite(n) ? n.toFixed(digits) : 'never');
const within = (n: number, low: number, high: number): boolean => n >= low && n <= high;
/** The middle family, and where eight of ten families are. */
const spread = (list: readonly number[], digits = 0): string =>
  `${round(median(list), digits)}  (${round(quantile(list, 0.1), digits)}-${round(quantile(list, 0.9), digits)})`;

export function targets({ families, roads, days, globes, lostPages }: Report): Target[] {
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

  const payers = Object.entries(FREE_TWIN).map(([habit, twin]) => ({
    habit,
    met: metMore(of(habit), of(twin), 30),
    strength: stronger(of(habit), of(DRY_TWIN), 30),
  }));
  const most = (part: 'met' | 'strength') => payers.reduce((a, b) => (b[part] > a[part] ? b : a));
  const [mostMet, strongest] = [most('met'), most('strength')];

  const finished = roads.filter((f) => globes.every((g) => f.diary.globes[g]));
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
      result: `${round(median(firstGlow))}  (${round(inTime * 100)} % of the families in time)`,
      met: within(median(firstGlow), 2, 3) && inTime >= 0.75,
    },
    {
      measure: 'Buttons left after a typical week',
      target: '10-25 % of income',
      result: `${round(left * 100)} %`,
      met: within(left, 0.1, 0.25),
    },
    {
      measure: 'Cheer-Offs won at the first try',
      target: 'at least 85 %',
      result: `${round(tries * 100)} %`,
      met: tries >= 0.85,
    },
    {
      measure: `A free player finishes all ${globes.length} globes`,
      target: 'yes',
      result: `${finished.length} of ${roads.length} children, last one on day ${round(Math.max(...lastDay))} of daily walks`,
      met: roads.length > 0 && finished.length === roads.length,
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
