/**
 * A scene stands still until its photo is taken. The first photos of an iPhone that a Mac has just switched on take half a minute, and whoever goes on
 * after a fixed time has one of the next scenes on them. So tools/parade-iphone.mjs writes the name of every photo into a file of this app.
 * Nobody can write into an app on an Android phone, but there a photo is a matter of a second.
 */
import { File, Paths } from 'expo-file-system';

const pause = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
/** As long as a quick photo needs. */
const STILL_MS = 7_000;
/** Then something is broken outside, and the other scenes shall be seen all the same. */
const PATIENCE_MS = 120_000;

export async function taken(name: string): Promise<void> {
  const note = new File(Paths.document, 'parade.txt');
  // whoever writes there has made the file before the app began
  if (!note.exists) return pause(STILL_MS);
  for (const start = Date.now(); note.textSync() !== name && Date.now() - start < PATIENCE_MS; ) await pause(200);
}
