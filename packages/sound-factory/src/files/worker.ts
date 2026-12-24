/** Runs in a worker thread: takes tasks one by one and sends back finished files. */
import { parentPort } from 'node:worker_threads';
import type { Made, Task } from './make.ts';
import { make } from './make.ts';

export type Answer = { task: Task; file: Uint8Array; made: Made } | { task: Task; error: string };

parentPort?.on('message', (task: Task) => {
  make(task).then(
    ({ file, made }) => parentPort!.postMessage({ task, file, made } satisfies Answer),
    (error: unknown) =>
      parentPort!.postMessage({
        task,
        error: error instanceof Error ? (error.stack ?? error.message) : String(error),
      } satisfies Answer),
  );
});
