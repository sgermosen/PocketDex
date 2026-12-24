/** What a pretend phone has played, shaken, shown and shared, so that tests can look it up. */
export interface Diary {
  sounds: string[];
  music: Array<string | null>;
  haptics: string[];
  notes: Array<{ id: string; title: string; body: string; at: number }>;
  shared: string[];
  saved: string[];
}
export const diary: Diary = { sounds: [], music: [], haptics: [], notes: [], shared: [], saved: [] };

export function write<K extends keyof Diary>(page: K, entry: Diary[K][number]): void {
  const list = diary[page] as Array<Diary[K][number]>;
  list.push(entry);
  if (list.length > 500) list.splice(0, 100);
}
