/** One globe, stage by stage: how long it takes and where children get stuck. */
import { content } from '@game/content';
import { LONG_ROADS } from '../../packages/content/test/family/index.ts';
import { asksFor } from './asks-for.ts';
import type { Played } from './family-worker.ts';
import { median, share, show, spread } from './numbers.ts';
import { playAll } from './play-all.ts';
import { table } from './table.ts';

/** GAME_DESIGN, section 2: a globe takes three to four weeks with three outings a week. */
const WEEKS = [3, 4] as const;
const OUTINGS_PER_WEEK = 3;

/** true when every child finishes it. */
export async function oneGlobe(id: string, count: number, threads: number): Promise<boolean> {
  const realm = content.realmById.get(id)!;
  const habit = LONG_ROADS[0];
  const jobs = Array.from({ length: count }, (_, number) => ({ habit, number, days: 400, untilFree: [id] }));
  const children = await playAll(jobs, threads);
  const before = content.realms.find((r) => r.id === realm.unlockAfter)?.stages.at(-1)?.id;
  const cleared = (f: Played, stage: string | undefined): number => (stage ? (f.diary.stages[stage] ?? Number.NaN) : 0);
  const took = (stage: string, from: string | undefined) => children.map((f) => cleared(f, stage) - cleared(f, from));

  console.log(`${realm.name}: ${count} children of eight who go out every day, with the globes before it\n`);
  const rows = realm.stages.map((stage, i) => {
    const tries = children.flatMap((f) => f.diary.tries[stage.id] ?? []);
    return [
      stage.id,
      stage.kind,
      stage.goals.map(asksFor).join(', '),
      show(median(took(stage.id, realm.stages[i - 1]?.id ?? before)), 1),
      stage.match ? share(tries.filter((n) => n === 1).length / count) : '',
      stage.match ? show(Math.max(...tries)) : '',
    ];
  });
  console.log(table(['Stage', 'Kind', 'Asks for', 'Outings', 'First try', 'Most tries'], rows));

  const last = realm.stages.at(-1)!.id;
  const finished = children.filter((f) => f.diary.globes[id]);
  const outings = took(last, before);
  const weeks = median(outings) / OUTINGS_PER_WEEK;
  const [least, most] = WEEKS;
  const fits = weeks < least ? 'shorter than' : weeks > most ? 'longer than' : 'as long as';
  console.log(`\nFinished by ${finished.length} of ${count} children after ${spread(outings)} outings.`);
  console.log(
    `With ${OUTINGS_PER_WEEK} outings a week that is ${show(weeks, 1)} weeks, ${fits} the ${least}-${most} weeks of the design.`,
  );
  return finished.length === count;
}
