/** Runs in a worker thread: takes the names of sounds one by one and sends back their finished files. */
import { parentPort } from 'node:worker_threads';
import type { AudioId } from '../ids.ts';
import type { Finished } from './make.ts';
import { make } from './make.ts';

export type Answer = { id: AudioId; finished: Finished[] } | { id: AudioId; error: string };

parentPort?.on('message', (id: AudioId) => {
  make(id).then(
    (finished) => parentPort!.postMessage({ id, finished } satisfies Answer),
    (error: unknown) => {
      const text = error instanceof Error ? (error.stack ?? error.message) : String(error);
      parentPort!.postMessage({ id, error: text } satisfies Answer);
    },
  );
});
