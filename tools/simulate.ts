/**
 * `npm run simulate`: a few hundred model families play for 60 days with the real rules and the real content. Compares
 * what happens to them with the targets of docs/GAME_DESIGN.md, section 16, and fails when one is missed.
 *   --families=20   families per habit
 *   --days=60       how long they play, at least 30
 *   --threads=2     default: all cores but one
 *
 * The model families live in packages/content/test/family. They are not very clever and not very lucky, on purpose.
 */
import { availableParallelism } from 'node:os';
import { content } from '@game/content';
import { FREE_TWIN, HABITS, LONG_ROADS, pagesWithoutAWay } from '../packages/content/test/family/index.ts';
import type { Job, Played } from './simulate/family-worker.ts';
import { buttonsLeft, dayOf, firstTry, median, metMore, percent, stronger, sum, walks } from './simulate/numbers.ts';
import { playAll } from './simulate/play-all.ts';
import { table } from './simulate/table.ts';
import { targets } from './simulate/targets.ts';

const option = (name: string, usual: number, least: number): number => {
  const given = process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1];
  const value = given === undefined ? usual : Number(given);
  if (Number.isInteger(value) && value >= least) return value;
  console.error(`--${name} must be a whole number from ${least}`);
  process.exit(1);
};
const count = option('families', 20, 1);
const days = option('days', 60, 30);
const threads = option('threads', Math.max(1, availableParallelism() - 1), 1);

const jobs: Job[] = [
  ...LONG_ROADS.map((habit) => ({ habit, number: 1, days: 400, untilDone: true })),
  ...HABITS.flatMap((habit) => Array.from({ length: count }, (_, number) => ({ habit, number, days }))),
];
const started = performance.now();
const played = await playAll(jobs, threads);
const seconds = (performance.now() - started) / 1000;
const work = process.cpuUsage().user / 1_000_000;

const families = played.filter((f) => HABITS.some((h) => h.id === f.habit));
const roads = played.filter((f) => LONG_ROADS.some((h) => h.id === f.habit));
const globes = content.realms.map((r) => r.id);

const show = (n: number): string => (Number.isFinite(n) ? String(Math.round(n)) : '-');
const compared = (habit: string, own: readonly Played[]): string => {
  const twin = FREE_TWIN[habit as keyof typeof FREE_TWIN];
  if (!twin) return '';
  const free = families.filter((f) => f.habit === twin);
  return `${percent(metMore(own, free, 30))} met, ${percent(stronger(own, free, 30))} strong`;
};

console.log(
  `${families.length} children in ${count * HABITS.length} families, ${days} days, ${globes.length} globes, ${content.species.length} creatures\n`,
);
console.log(
  table(
    [
      'Habit',
      'Outings',
      'Helped',
      'Minutes',
      'Pages: week 1',
      `day ${days}`,
      'Globe 1',
      'Globe 2',
      'First Glow-Up',
      'Buttons left',
      'First try',
      'Level',
      'Free twin, day 30',
    ],
    HABITS.map((h) => {
      const own = families.filter((f) => f.habit === h.id);
      const outside = walks(own);
      return [
        h.title,
        show(median(own.map((f) => f.diary.outings.filter((o) => o.kind !== 'visit').length))),
        (sum(outside.map((o) => o.helped)) / outside.length).toFixed(1),
        show(median(outside.map((o) => o.minutes))),
        show(median(own.map((f) => f.diary.pages[7] ?? 0))),
        show(median(own.map((f) => f.diary.pages.at(-1) ?? 0))),
        `day ${show(median(dayOf(own, globes[0]!)))}`,
        `day ${show(median(dayOf(own, globes[1] ?? '')))}`,
        `outing ${show(median(own.map((f) => f.diary.firstGlowUp ?? Number.POSITIVE_INFINITY)))}`,
        `${show(buttonsLeft(own, days) * 100)} %`,
        `${show(firstTry(own) * 100)} %`,
        show(median(own.map((f) => f.level))),
        compared(h.id, own),
      ];
    }),
  ),
);
console.log('\nEvery day until all globes are free, without paying:');
console.log(
  table(
    ['Child', ...globes.map((_, i) => `Globe ${i + 1}`), 'Pages', 'Most tries'],
    LONG_ROADS.flatMap((h) =>
      roads
        .filter((f) => f.habit === h.id)
        .map((f) => {
          const [stage = '-', tries = 0] = Object.entries(f.diary.tries).sort((a, b) => b[1] - a[1])[0] ?? [];
          return [
            h.title,
            ...globes.map((g) => `day ${show(dayOf([f], g)[0]!)}`),
            String(f.diary.pages.at(-1)),
            `${tries} (${stage})`,
          ];
        }),
    ),
  ),
);

const results = targets({ families, roads, days, globes, lostPages: pagesWithoutAWay(content) });
console.log('');
console.log(
  table(
    ['Measure', 'Target', 'Result', ''],
    results.map((r) => [r.measure, r.target, r.result, r.met ? 'ok' : 'MISSED']),
  ),
);
const missed = results.filter((r) => !r.met).length;
console.log(
  `\n${missed ? `${missed} of ${results.length} targets missed` : 'All targets met'} (${seconds.toFixed(0)} s, ${work.toFixed(0)} s of work for ${threads} threads)`,
);
process.exit(missed ? 1 : 0);
