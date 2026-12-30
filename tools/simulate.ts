/**
 * `npm run simulate`: a few hundred model families play for 60 days with the real rules and the real content. Compares
 * what happens to them with the targets of docs/GAME_DESIGN.md, section 16, and fails when one is missed.
 *   --globe=<id>       only this globe, stage by stage: how long it takes and where children get stuck
 *   --festival=<id>    only this festival, for families who are new on its first day
 *   --families=20      families per habit, or children for one globe or festival
 *   --days=60          how long they play, at least 30
 *   --threads=2        all cores but one, if nothing is said
 *
 * One globe or one festival is a quick look while you write it. The judge is the run without them: every number acts on all.
 *
 * The model families live in packages/content/test/family. They are not very clever and not very lucky, on purpose.
 */
import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import { content } from '@game/content';
import { everything } from './simulate/everything.ts';
import { oneFestival } from './simulate/one-festival.ts';
import { oneGlobe } from './simulate/one-globe.ts';

const stop = (why: string): never => {
  console.error(why);
  process.exit(1);
};
const text = { type: 'string' } as const;
function given(): Partial<Record<'globe' | 'festival' | 'families' | 'days' | 'threads', string>> {
  try {
    return parseArgs({ options: { globe: text, festival: text, families: text, days: text, threads: text } }).values;
  } catch (e) {
    return stop((e as Error).message);
  }
}
const { globe, festival, ...numbers } = given();
const whole = (name: keyof typeof numbers, usual: number, least: number): number => {
  const value = Number(numbers[name] ?? usual);
  return Number.isInteger(value) && value >= least ? value : stop(`--${name} must be a whole number from ${least}`);
};
const known = (id: string, all: ReadonlyArray<{ id: string }>): string =>
  all.some((x) => x.id === id) ? id : stop(`"${id}" is not in the game. There are: ${all.map((x) => x.id).join(', ')}`);

const threads = whole('threads', Math.max(1, availableParallelism() - 1), 1);
const started = performance.now();
const good = globe
  ? await oneGlobe(known(globe, content.realms), whole('families', 6, 1), threads)
  : festival
    ? await oneFestival(known(festival, content.events), whole('families', 20, 1), threads)
    : await everything(whole('families', 20, 1), whole('days', 60, 30), threads);

const seconds = Math.round((performance.now() - started) / 1000);
console.log(`(${seconds} s, ${Math.round(process.cpuUsage().user / 1_000_000)} s of work for ${threads} threads)`);
process.exit(good ? 0 : 1);
