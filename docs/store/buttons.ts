/** Do the notes for the testers call every button by the name that it has in the app? */
import { en } from '../../packages/i18n/src/en/index.ts';

type Texts = string | { readonly [key: string]: Texts };
const all = (texts: Texts): string[] => (typeof texts === 'string' ? [texts] : Object.values(texts).flatMap(all));
const known = new Set(all(en));
const tabs = new Set<string>(Object.values(en.shell.tabs));

/** What has no words on it, or what somebody does instead of touching a button. */
const NO_NAME = /^(teacup|confirm)\b/;

/** One step of a way: `Account`, `Family store. Only adults can open it.` The words after the name end the sentence. */
function isThere(step: string, last: boolean): boolean {
  if (NO_NAME.test(step) || known.has(step)) return true;
  return last && [...known].some((text) => step.startsWith(text) && /^[.,;:)\n]/.test(step.slice(text.length)));
}

/**
 * Names in a note that the app does not know. Two kinds are looked at: a text in quotes, "Say hello", and the steps of a way,
 * Family tab > teacup > Account > Sign in.
 */
export function buttonsMissingIn(note: string): string[] {
  const quoted = [...note.matchAll(/"([^"\n]+)"/g)].map(([, text]) => text!).filter((text) => !known.has(text));
  const ways = note.split('\n').flatMap((line) => {
    // a sentence may hold two ways, so each one begins at its tab
    const starts = [...line.matchAll(/(\p{Lu}\w*) tab > /gu)];
    return starts.flatMap((start, i) => {
      const steps = line.slice(start.index + start[0].length, starts[i + 1]?.index).split(' > ');
      return [
        ...(tabs.has(start[1]!) ? [] : [`${start[1]} tab`]),
        ...steps
          .filter((step, at) => !isThere(step.trim(), at === steps.length - 1))
          .map((step) => step.split(/[.,;]/)[0]!),
      ];
    });
  });
  return [...new Set([...quoted, ...ways])];
}
