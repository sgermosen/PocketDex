/** Pages of the grown-ups from which another phone reads a code right now. The question at their door waits for them (door.ts). */
const pages = new Set<symbol>();

export const isRead = (): boolean => pages.size > 0;

/** Returns what ends it. */
export function readFrom(): () => void {
  const page = Symbol();
  pages.add(page);
  return () => void pages.delete(page);
}
