/** The boxes of the store texts: a code block that begins with ```text <field>. What stands in them goes into a console, and the pictures take their lines from there. */
import { readFileSync } from 'node:fs';

const here = new URL('./', import.meta.url);

export const read = (file: string): string => readFileSync(new URL(file, here), 'utf8');
/** boxes('LISTING_EN.md').get('both.captions') */
export const boxes = (file: string): Map<string, string> =>
  new Map([...read(file).matchAll(/^```text (\S+)\n([\s\S]*?)\n```$/gm)].map(([, field, text]) => [field!, text!]));
