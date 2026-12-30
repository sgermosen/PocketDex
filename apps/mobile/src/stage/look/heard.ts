/**
 * Which materials does the engine know by now? A new one is only a letter to the thread that draws, and that thread also puts up the views.
 * When it is busy it takes the newest views first. On an iPhone a sheet that names a material before its letter was read turns into a grey
 * sheet, and stays one. So a name counts only when a question that was asked behind the letter has been answered.
 */
export function createHeard(ask: () => Promise<unknown>) {
  const known = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    /** Call it right after the engine was told. The promise comes back when the engine knows these names. */
    async told(names: readonly string[]): Promise<void> {
      // no as an answer is an answer too: it came the same way
      await ask().catch(() => undefined);
      for (const name of names) known.add(name);
      for (const listener of [...listeners]) listener();
    },
    knows: (name: string): boolean => known.has(name),
    /** Another number means that something new can be drawn. */
    count: (): number => known.size,
    onChange(listener: () => void): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
