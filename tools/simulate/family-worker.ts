/** Plays one family after the other in its own thread and sends back their diaries. */
import { parentPort } from 'node:worker_threads';
import { content } from '@game/content';
import type { Diary, Habit } from '../../packages/content/test/family/index.ts';
import { playFamily } from '../../packages/content/test/family/index.ts';

export interface Job {
  habit: Habit;
  number: number;
  days: number;
  firstDay?: string;
  /** Stop as soon as these globes are free. */
  untilFree?: readonly string[];
}
export interface Played {
  habit: string;
  number: number;
  diary: Diary;
  level: number;
}

export function play({ habit, number, days, firstDay, untilFree }: Job): Played[] {
  return playFamily(content, habit, number, days, {
    ...(firstDay ? { firstDay } : {}),
    ...(untilFree ? { until: ({ state }) => untilFree.every((id) => state.realms[id]?.cleared) } : {}),
  }).map(({ state, diary }) => ({ habit: habit.id, number, diary, level: state.level }));
}

parentPort?.on('message', (job: Job) => parentPort!.postMessage(play(job)));
