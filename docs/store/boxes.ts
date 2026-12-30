/** The boxes of the store texts: a code block that begins with ```text <field>. What stands in them goes into a console, and the pictures take their lines from there. */
import { readFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);

export const read = (file: string): string => readFileSync(new URL(file, here), 'utf8');
/** boxes('LISTING_EN.md').get('both.captions') */
export const boxes = (file: string): Map<string, string> =>
  new Map([...read(file).matchAll(/^```text (\S+)\n([\s\S]*?)\n```$/gm)].map(([, field, text]) => [field!, text!]));

/** Lines on the pictures: one for each of the eight, and none so long that its letters become small. */
export const CAPTIONS = { lines: 8, longest: 45 } as const;
/** The lines of a language, in the order of the pictures. Whoever writes one too many hears it before the pictures are made, not after half an hour. */
export function captionsIn(text: string): string[] {
  const lines = text.split('\n');
  if (lines.length !== CAPTIONS.lines) throw new Error(`both.captions has ${lines.length} lines instead of 8`);
  for (const [i, line] of lines.entries())
    if (!line.trim() || [...line].length > CAPTIONS.longest)
      throw new Error(
        `Line ${i + 1} of both.captions has ${[...line].length} characters, 1 to ${CAPTIONS.longest} are allowed: ${line}`,
      );
  return lines;
}
