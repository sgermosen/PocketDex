/** Do the notes for the testers call every button by the name that it has in the app? */
import { en } from '../../packages/i18n/src/en/index.ts';

type Texts = string | { readonly [key: string]: Texts };
const all = (texts: Texts): string[] => (typeof texts === 'string' ? [texts] : Object.values(texts).flatMap(all));
const known = new Set(all(en));
const tabs = new Set<string>(Object.values(en.shell.tabs));

/**
 * The first word after the teacup is a door in the room of the grown-ups, and the second one stands behind this door. Only that it exists somewhere
 * in the app is not enough: until 30 December a tester without an account was sent to "Account > Sign in", and a guest has no such door.
 */
const doors = new Map<string, Set<string>>(
  Object.entries(en.parents.door).map(([id, { title }]) => [
    title,
    id.startsWith('account')
      ? new Set(all(en.account.manage))
      : id.startsWith('rules')
        ? new Set(all(en.rules))
        : known,
  ]),
);

/** What has no words on it, or what somebody does instead of touching a button. */
const NO_NAME = /^(teacup|confirm)\b/;

/** One step of a way: `Account`, `Family store. Only adults can open it.` The words after the name end the sentence. */
function isThere(step: string, last: boolean, here: ReadonlySet<string>): boolean {
  if (NO_NAME.test(step) || here.has(step)) return true;
  return last && [...here].some((text) => step.startsWith(text) && /^[.,;:)\n]/.test(step.slice(text.length)));
}
/** What can be touched after the steps before this one. */
function around(steps: readonly string[]): ReadonlySet<string> {
  const named = steps.filter((step) => !NO_NAME.test(step));
  if (!steps.some((step) => step.startsWith('teacup'))) return known;
  return named.length === 0 ? new Set(doors.keys()) : (doors.get(named[0]!) ?? known);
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
      const steps = line
        .slice(start.index + start[0].length, starts[i + 1]?.index)
        .split(' > ')
        .map((step) => step.trim());
      return [
        ...(tabs.has(start[1]!) ? [] : [`${start[1]} tab`]),
        ...steps
          .filter((step, at) => !isThere(step, at === steps.length - 1, around(steps.slice(0, at))))
          .map((step) => step.split(/[.,;]/)[0]!),
      ];
    });
  });
  return [...new Set([...quoted, ...ways])];
}
