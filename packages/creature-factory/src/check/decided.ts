import { type Problem, warning } from './problem.ts';

/** A number that stands alone, like 0.16 or 7,012; not one inside of a name or a colour. */
const NUMBER = /(?<![\w#.,-])\d+(?:[.,]\d+)*(?!\w)/g;
/** So far the numbers of a decided warning may change until it is said again. */
const ABOUT = 1.25;

/** What a warning says without its numbers, and the numbers. */
function read(text: string): { words: string; amounts: number[] } {
  const plain = text.replaceAll('"', '');
  return {
    words: plain.replace(NUMBER, '#'),
    amounts: (plain.match(NUMBER) ?? []).map((n) => Number(n.replaceAll(',', ''))),
  };
}

const isAbout = (a: number, b: number): boolean => Math.max(a, b) <= Math.min(a, b) * ABOUT;

/**
 * The warnings that are left when somebody has looked at the others and wants them like that: "meant" in the recipe repeats what
 * they have found, word for word. A new warning is seen again this way, also when a part that may cover the mouth a little now
 * covers all of it.
 */
export function undecided(problems: readonly Problem[], meant?: unknown): Problem[] {
  // a list that is none, or holds something else, is an error of its own
  const texts = Array.isArray(meant) ? meant.filter((text) => typeof text === 'string') : [];
  const decided = texts.map((text) => ({ text, ...read(text) }));
  const found = new Set<string>();
  const left = problems.flatMap((problem) => {
    const { words, amounts } = read(problem.message);
    const short = read(problem.finding ?? problem.message).words;
    const same = decided.filter((d) => problem.level === 'warning' && (d.words === short || d.words === words));
    for (const { text } of same) found.add(text);
    if (same.some((d) => d.amounts.every((amount, i) => isAbout(amount, amounts[i])))) return [];
    return [same.length ? warning(`${problem.message} (more or less than what is "meant")`) : problem];
  });
  // a broken recipe is not looked at to the end
  if (problems.some((p) => p.level === 'error')) return left;
  const old = decided.filter(({ text }) => !found.has(text));
  return [...left, ...old.map(({ text }) => warning(`"meant" is about something that is not so any more: ${text}`))];
}
