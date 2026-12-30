/** All kinds of families against the targets of the game design. */
import { content } from '@game/content';
import { DRY_TWIN, FREE_TWIN, HABITS, LONG_ROADS, pagesWithoutAWay } from '../../packages/content/test/family/index.ts';
import type { Job, Played } from './family-worker.ts';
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
  stronger,
  sum,
  walks,
} from './numbers.ts';
import { playAll } from './play-all.ts';
import { QUIET_HEAD, quietRow } from './quiet.ts';
import { table } from './table.ts';
import { targets } from './targets.ts';

const globes = content.realms.map((r) => r.id);

/** Paying families and their free twins are compared after this many days. */
const COMPARED_ON = 30;
/**
 * They are three times as many as the others. Twenty against twenty differ by up to 2 % through luck alone, and a target of
 * 3 % would be missed now and then although nobody has changed anything about money.
 */
const COMPARED_TIMES = 3;
const COMPARED = new Set<string>([DRY_TWIN, ...Object.entries(FREE_TWIN).flat()]);

/** So many children of each kind go all the way: enough to see a wall that stops one of them. */
const ON_THE_ROAD = 12;

const dayName = (day: number): string => (Number.isFinite(day) ? `day ${show(day)}` : 'not yet');

function habitTable(families: readonly Played[], twins: readonly Played[], days: number): string {
  const of = (habit: string) => families.filter((f) => f.habit === habit);
  const middle = (own: readonly Played[], value: (d: Played['diary']) => number): string =>
    show(median(own.map((f) => value(f.diary))));
  const compared = (habit: string): string => {
    const twin = FREE_TWIN[habit as keyof typeof FREE_TWIN];
    if (!twin) return '';
    const [own, free] = [habit, twin].map((id) => twins.filter((f) => f.habit === id)) as [Played[], Played[]];
    return `${percent(metMore(own, free, COMPARED_ON))} met, ${percent(stronger(own, free, COMPARED_ON))} strong`;
  };
  const head = ['Habit', 'Outings', 'Helped', 'Minutes', 'Pages: week 1', `day ${days}`, 'Globe 1', 'Globe 2'];
  const more = ['First Glow-Up', 'Buttons left', 'First try', 'Level', `Free twin, day ${COMPARED_ON}`];
  const rows = HABITS.map(({ id, title }) => {
    const own = of(id);
    const outside = walks(own);
    return [
      title,
      middle(own, (d) => d.outings.filter((o) => o.kind !== 'visit').length),
      (sum(outside.map((o) => o.helped)) / outside.length).toFixed(1),
      show(median(outside.map((o) => o.minutes))),
      middle(own, (d) => d.pages[7] ?? 0),
      middle(own, (d) => d.pages.at(-1) ?? 0),
      dayName(median(dayOf(own, globes[0]!))),
      dayName(median(dayOf(own, globes[1] ?? ''))),
      `outing ${middle(own, (d) => d.firstGlowUp ?? Number.POSITIVE_INFINITY)}`,
      share(buttonsLeft(own, days)),
      share(firstTry(own)),
      show(median(own.map((f) => f.level))),
      compared(id),
    ];
  });
  return table([...head, ...more], rows);
}

function roadTable(roads: readonly Played[]): string {
  const rows = LONG_ROADS.map(({ id, title }) => {
    const own = roads.filter((f) => f.habit === id);
    const [longest, tries] = [longestStage(own), mostTries(own)];
    return [
      title,
      ...globes.map((g) => dayName(median(dayOf(own, g)))),
      show(median(own.map((f) => f.diary.pages.at(-1) ?? 0))),
      `${show(longest.value)} (${longest.stage})`,
      `${tries.value} (${tries.stage})`,
    ];
  });
  const head = [
    'The middle child',
    ...globes.map((_, i) => `Globe ${i + 1}`),
    'Pages',
    'Longest stage',
    'Most tries of all',
  ];
  return table(head, rows);
}

/** true when no target is missed. */
export async function everything(count: number, days: number, threads: number): Promise<boolean> {
  const jobs: Job[] = [
    ...LONG_ROADS.flatMap((habit) =>
      Array.from({ length: ON_THE_ROAD }, (_, number) => ({ habit, number, days: 400, untilFree: globes })),
    ),
    ...HABITS.flatMap((habit) =>
      Array.from({ length: count * (COMPARED.has(habit.id) ? COMPARED_TIMES : 1) }, (_, number) => ({
        habit,
        number,
        days: number < count ? days : COMPARED_ON,
      })),
    ),
  ];
  const played = await playAll(jobs, threads);
  const twins = played.filter((f) => COMPARED.has(f.habit));
  const families = played.filter((f) => f.number < count && HABITS.some((h) => h.id === f.habit));
  const roads = played.filter((f) => LONG_ROADS.some((h) => h.id === f.habit));
  const size = `${globes.length} globes, ${content.species.length} creatures`;
  console.log(`${families.length} children in ${count * HABITS.length} families, ${days} days, ${size}`);
  console.log(`Paying families and their free twins: ${count * COMPARED_TIMES} of each kind, ${COMPARED_ON} days\n`);
  console.log(habitTable(families, twins, days));
  console.log(`\nWhat the middle family does not show. How many know such a day:`);
  const quiet = HABITS.map(({ id, title }) => [title, ...quietRow(families.filter((f) => f.habit === id))]);
  console.log(table(['Habit', ...QUIET_HEAD], quiet));
  console.log(`\nEvery day until all globes are free, without paying, ${ON_THE_ROAD} children of each kind:`);
  console.log(roadTable(roads));

  const results = targets({ families, twins, roads, days, globes, lostPages: pagesWithoutAWay(content) });
  const rows = results.map((r) => [r.measure, r.target, r.result, r.met ? 'ok' : 'MISSED']);
  console.log(`\n${table(['Measure', 'Target', 'Result', ''], rows)}`);
  const missed = results.filter((r) => !r.met).length;
  console.log(`\n${missed ? `${missed} of ${results.length} targets missed` : 'All targets met'}`);
  return missed === 0;
}
