/** What a pretend phone has played, shaken, shown, shared and opened, so that tests can look it up. */
export interface Diary {
  /** Without the steps: hundreds of them would push everything else off this page. */
  sounds: string[];
  steps: string[];
  /** All loops that were on, noted whenever one begins or ends. The last entry is what goes on now. */
  loops: string[][];
  /** Every piece that was asked for: "cozy-hollow" alone, "cozy-hollow-wonder" with all of its instruments, null = silence. */
  music: Array<string | null>;
  haptics: string[];
  notes: Array<{ id: string; title: string; body: string; at: number }>;
  shared: string[];
  saved: string[];
  /** Pages and letters that would have left the app. */
  opened: string[];
  /** true = the screen was told to stay on, false = it may go dark. */
  awake: boolean[];
  /** true = nobody can take a picture of the window, and the list of open apps shows an empty page. */
  hidden: boolean[];
  /** What the phone has asked for with a question of its own. */
  asked: string[];
}
export const diary: Diary = {
  sounds: [],
  steps: [],
  loops: [],
  music: [],
  haptics: [],
  notes: [],
  shared: [],
  saved: [],
  opened: [],
  awake: [],
  hidden: [],
  asked: [],
};

export function write<K extends keyof Diary>(page: K, entry: Diary[K][number]): void {
  const list = diary[page] as Array<Diary[K][number]>;
  list.push(entry);
  if (list.length > 500) list.splice(0, 100);
}
