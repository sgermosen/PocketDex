/** Gives the jobs to a few threads. */
import { Worker } from 'node:worker_threads';
import type { Job, Played } from './family-worker.ts';

export async function playAll(jobs: readonly Job[], threads: number): Promise<Played[]> {
  // the long ones first, so that no thread is left alone with one at the end
  const queue = [...jobs].sort((a, b) => b.days - a.days);
  const played: Played[] = [];
  const thread = (): Promise<void> =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./family-worker.ts', import.meta.url));
      const next = (): void => {
        const job = queue.shift();
        if (job) worker.postMessage(job);
        else void worker.terminate().then(() => resolve());
      };
      worker.on('message', (families: Played[]) => {
        played.push(...families);
        next();
      });
      worker.on('error', reject);
      next();
    });
  await Promise.all(Array.from({ length: Math.min(threads, queue.length) }, thread));
  // threads finish in any order, the report must not
  return played.sort((a, b) => a.habit.localeCompare(b.habit) || a.number - b.number);
}
