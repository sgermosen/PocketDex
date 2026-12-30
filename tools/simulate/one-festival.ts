/** One festival for families who start to play on its first day: does everybody get to the end of the path? */
import { content } from '@game/content';
import type { EventDef } from '@game/core';
import { DAY } from '@game/core';
import { HABITS } from '../../packages/content/test/family/index.ts';
import { asksFor } from './asks-for.ts';
import { median, share, show, spread } from './numbers.ts';
import { playAll } from './play-all.ts';
import { table } from './table.ts';

/** docs/guides/ADD_A_FESTIVAL.md: a family with little time still sees all of it. */
const WALKS = 3;

/** The next run that begins after the first day of all simulations. */
function nextRun({ window }: EventDef): { firstDay: string; days: number } {
  const [from, to] = 'from' in window ? [window.from, window.to] : [`2026-${window.start}`, `2026-${window.end}`];
  const at = (day: string): number => Date.parse(`${day}T00:00:00Z`);
  const length = at(to) - at(from);
  const nextYear = (day: string): string => `2027${day.slice(4)}`;
  const start = 'from' in window || at(from) >= Date.UTC(2026, 9, 5) ? from : nextYear(from);
  return { firstDay: start, days: 1 + Math.round((length < 0 ? length + 365 * DAY : length) / DAY) };
}

/** true when the middle family needs at most three walks. */
export async function oneFestival(id: string, count: number, threads: number): Promise<boolean> {
  const event = content.eventById.get(id)!;
  const { firstDay, days } = nextRun(event);
  const habit = HABITS[0];
  const jobs = Array.from({ length: count }, (_, number) => ({ habit, number, days, firstDay }));
  const children = await playAll(jobs, threads);
  const quests = [...event.quests].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const doneIn = (quest: string) => children.map((f) => f.diary.quests[quest] ?? Number.POSITIVE_INFINITY);
  const byTheEnd = (list: readonly number[]): string => share(list.filter(Number.isFinite).length / count);

  console.log(`${event.name}: ${count} children with three outings a week, new on ${firstDay}, ${days} days\n`);
  const rows = quests.map((q) => [
    q.id,
    asksFor(q.objective),
    `outing ${show(median(doneIn(q.id)))}`,
    byTheEnd(doneIn(q.id)),
  ]);
  console.log(table(['Quest', 'Asks for', 'Done in', 'Done by the end'], rows));

  const all = children.map((f) => Math.max(...quests.map((q) => f.diary.quests[q.id] ?? Number.POSITIVE_INFINITY)));
  const met = median(all) <= WALKS;
  console.log(`\nThe whole path takes ${spread(all)} outings. ${byTheEnd(all)} get to its end in time.`);
  console.log(met ? `Finishable in ${WALKS} walks, as the guide asks.` : `The guide asks for at most ${WALKS} walks.`);
  return met;
}
