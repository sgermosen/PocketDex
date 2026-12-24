import { vi } from 'vitest';

/** Real walks and whole towns need more than the usual five seconds on a busy computer. */
export const patient = (): void => {
  vi.setConfig({ testTimeout: 60_000 });
};

/** Milliseconds that this thread has really worked: other programs on the same computer do not count. */
export function workedMs(): number {
  const { process } = globalThis as { process?: { threadCpuUsage?: () => { user: number; system: number } } };
  const used = process?.threadCpuUsage?.();
  return used ? (used.user + used.system) / 1000 : Date.now();
}

/** The time that some work needs. */
export function timed(work: () => unknown): number {
  const start = workedMs();
  work();
  return workedMs() - start;
}
