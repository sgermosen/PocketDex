import { Worker } from 'node:worker_threads';
import type { AudioId } from '../ids.ts';
import type { Finished } from './make.ts';
import type { Answer } from './worker.ts';

/** Hands out the sounds to a few threads. Rejects with the first error and stops everybody. */
export async function makeAll(
  ids: readonly AudioId[],
  threads: number,
  done: (id: AudioId, finished: Finished[]) => void,
): Promise<void> {
  const open = [...ids];
  const workers: Worker[] = [];
  const work = (): Promise<void> =>
    new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url));
      workers.push(worker);
      const next = (): void => {
        const id = open.shift();
        if (id) worker.postMessage(id);
        else resolve();
      };
      worker.on('error', reject);
      worker.on('message', (answer: Answer) => {
        if ('error' in answer) {
          reject(new Error(`${answer.id}: ${answer.error}`));
          return;
        }
        // a Buffer arrives from another thread as plain bytes
        done(
          answer.id,
          answer.finished.map(({ made, file }) => ({ made, file: Buffer.from(file) })),
        );
        next();
      });
      next();
    });
  try {
    await Promise.all(Array.from({ length: Math.min(threads, open.length) }, work));
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}
