import { Worker } from 'node:worker_threads';
import type { Made, Task } from './make.ts';
import type { Answer } from './worker.ts';

/** Hands out the tasks to a few threads. Rejects with the first error and stops everybody. */
export async function makeAll(
  tasks: readonly Task[],
  threads: number,
  done: (made: Made, file: Buffer) => void,
): Promise<void> {
  const open = [...tasks];
  const workers: Worker[] = [];
  try {
    await Promise.all(
      Array.from(
        { length: Math.min(threads, open.length) },
        () =>
          new Promise<void>((resolve, reject) => {
            const worker = new Worker(new URL('./worker.ts', import.meta.url));
            workers.push(worker);
            const next = (): void => {
              const task = open.shift();
              if (task) worker.postMessage(task);
              else resolve();
            };
            worker.on('error', reject);
            worker.on('message', (answer: Answer) => {
              if ('error' in answer) {
                reject(new Error(`${answer.task.id} (${answer.task.variation + 1}): ${answer.error}`));
                return;
              }
              done(answer.made, Buffer.from(answer.file));
              next();
            });
            next();
          }),
      ),
    );
  } finally {
    await Promise.all(workers.map((worker) => worker.terminate()));
  }
}
