/** All kinds of families against the targets of the game design. */
import { content } from '@game/content';
import { FREE_TWIN, HABITS, LONG_ROADS, pagesWithoutAWay } from '../../packages/content/test/family/index.ts';
import type { Job, Played } from './family-worker.ts';
import {
  buttonsLeft,
  dayOf,
  firstTry,
  median,
  metMore,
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

function habitTable(families: readonly Played[], days: number): string {
  const of = (habit: string) => families.filter((f) => f.habit === habit);
  const middle = (own: readonly Played[], value: (d: Played['diary']) => number): string =>
    show(median(own.map((f) => value(f.diary))));
  const compared = (habit: string): string => {
    const twin = FREE_TWIN[habit as keyof typeof FREE_TWIN];
    if (!twin) return '';
    const [own, free] = [of(habit), of(twin)];
    return `${percent(metMore(own, free, 30))} met, ${percent(stronger(own, free, 30))} strong`;
  };
  const head = ['Habit', 'Outings', 'Helped', 'Minutes', 'Pages: week 1', `day ${days}`, 'Globe 1', 'Globe 2'];
  const more = ['First Glow-Up', 'Buttons left', 'First try', 'Level', 'Free twin, day 30'];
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
      `day ${show(median(dayOf(own, globes[0]!)))}`,
      `day ${show(median(dayOf(own, globes[1] ?? '')))}`,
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
  const rows = LONG_ROADS.flatMap(({ id, title }) =>
    roads
      .filter((f) => f.habit === id)
      .map((f) => {
        const [stage = '-', tries = 0] = Object.entries(f.diary.tries).sort((a, b) => b[1] - a[1])[0] ?? [];
        const days = globes.map((g) => `day ${show(dayOf([f], g)[0]!)}`);
        return [title, ...days, String(f.diary.pages.at(-1)), `${tries} (${stage})`];
      }),
  );
  return table(['Child', ...globes.map((_, i) => `Globe ${i + 1}`), 'Pages', 'Most tries'], rows);
}

/** true when no target is missed. */
export async function everything(count: number, days: number, threads: number): Promise<boolean> {
  const jobs: Job[] = [
    ...LONG_ROADS.map((habit) => ({ habit, number: 1, days: 400, untilFree: globes })),
    ...HABITS.flatMap((habit) => Array.from({ length: count }, (_, number) => ({ habit, number, days }))),
  ];
  const played = await playAll(jobs, threads);
  const families = played.filter((f) => HABITS.some((h) => h.id === f.habit));
  const roads = played.filter((f) => LONG_ROADS.some((h) => h.id === f.habit));
  const size = `${globes.length} globes, ${content.species.length} creatures`;
  console.log(`${families.length} children in ${count * HABITS.length} families, ${days} days, ${size}\n`);
  console.log(habitTable(families, days));
  console.log(`\nWhat the middle family does not show. How many know such a day:`);
  const quiet = HABITS.map(({ id, title }) => [title, ...quietRow(families.filter((f) => f.habit === id))]);
  console.log(table(['Habit', ...QUIET_HEAD], quiet));
  console.log('\nEvery day until all globes are free, without paying:');
  console.log(roadTable(roads));

  const results = targets({ families, roads, days, globes, lostPages: pagesWithoutAWay(content) });
  const rows = results.map((r) => [r.measure, r.target, r.result, r.met ? 'ok' : 'MISSED']);
  console.log(`\n${table(['Measure', 'Target', 'Result', ''], rows)}`);
  const missed = results.filter((r) => !r.met).length;
  console.log(`\n${missed ? `${missed} of ${results.length} targets missed` : 'All targets met'}`);
  return missed === 0;
}
