/** Plays one family after the other in its own thread and sends back their diaries. */
import { parentPort } from 'node:worker_threads';
import { content } from '@game/content';
import type { Diary, FamilyResult, Habit } from '../../packages/content/test/family/index.ts';
import { playFamily } from '../../packages/content/test/family/index.ts';

export interface Job {
  habit: Habit;
  number: number;
  days: number;
  /** Stop as soon as every globe is free. */
  untilDone?: boolean;
}
export interface Played {
  habit: string;
  number: number;
  diary: Diary;
  level: number;
}

const allFree = (state: FamilyResult['state']): boolean => content.realms.every((r) => state.realms[r.id]?.cleared);

export function play({ habit, number, days, untilDone }: Job): Played[] {
  return playFamily(content, habit, number, days, untilDone ? (p) => allFree(p.state) : undefined).map(
    ({ state, diary }) => ({ habit: habit.id, number, diary, level: state.level }),
  );
}

parentPort?.on('message', (job: Job) => parentPort!.postMessage(play(job)));
