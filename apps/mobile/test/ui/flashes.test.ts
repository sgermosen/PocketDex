/**
 * Never more than three flashes in a second: light that comes and goes faster can hurt people with photosensitive epilepsy
 * (docs/UX_BLUEPRINT.md 1.8). Everything that repeats is read here, and one turn of it takes a third of a second or longer.
 * Large bright areas (fx/Washes.tsx, fx/recipes.ts) come and go once, which a machine cannot read out of the code.
 */
import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

const SOURCE = resolve(import.meta.dirname, '../../src');
const SHORTEST_MS = 334;
/** Quicker ones, each with the reason why nobody sees a flash. */
const QUICK: Record<string, string> = {
  'ui/game/CharacterPortrait.tsx': 'a head bobs by two points while somebody speaks: a movement, not a light',
  'features/friends/Parcel.tsx': 'a small parcel shivers by a few degrees, and only without calm mode: a movement, not a light',
};
/** Their length is no number in the code. By hand: each of them takes longer than SHORTEST_MS. */
const COUNTED: Record<string, string> = {};

interface Turn {
  file: string;
  /** Shortest time of one turn, or null: the code does not say it with a number. */
  ms: number | null;
}
/** Whole calls, up to the bracket that closes them. */
function callsOf(source: string, name: string): string[] {
  return [...source.matchAll(new RegExp(`\\b${name}\\(`, 'g'))].map(({ index }) => {
    let end = index + name.length + 1;
    for (let open = 1; open > 0 && end < source.length; end++)
      open += source[end] === '(' ? 1 : source[end] === ')' ? -1 : 0;
    return source.slice(index, end);
  });
}
function lengthOf(call: string, source: string): number | null {
  const valueOf = (words: string): number | null => {
    if (/^[\d_.]+$/.test(words)) return Number(words.replaceAll('_', ''));
    const said = new RegExp(`\\bconst ${words} = ([\\d_.]+);`).exec(source)?.[1];
    return said ? Number(said.replaceAll('_', '')) : null;
  };
  const pieces = [...call.matchAll(/duration: ([^,}]+)|withDelay\(\s*([^,]+),/g)].map(([, a, b]) =>
    valueOf((a ?? b)!.trim()),
  );
  const known = pieces.filter((ms) => ms !== null);
  const sum = known.reduce((all, ms) => all + ms, 0);
  // what is not a number only makes it longer
  return known.length === pieces.length || sum >= SHORTEST_MS ? sum : null;
}
const turns: Turn[] = globSync('**/*.{ts,tsx}', { cwd: SOURCE })
  .filter((file) => !file.startsWith('debug/'))
  .flatMap((file) => {
    const source = readFileSync(resolve(SOURCE, file), 'utf8');
    return callsOf(source, 'withRepeat').map((call) => ({ file, ms: lengthOf(call, source) }));
  });

it('nothing flashes more than three times in a second', () => {
  expect(turns.length, 'this test still finds what repeats').toBeGreaterThan(20);
  const quick = turns.filter(({ file, ms }) => ms !== null && ms > 0 && ms < SHORTEST_MS && !QUICK[file]);
  expect(quick, 'make one turn longer, or say in QUICK why it is no flash').toEqual([]);
});

it('knows how long everything takes that repeats', () => {
  const unknown = turns.filter(({ file, ms }) => (ms === null || ms === 0) && !COUNTED[file]).map(({ file }) => file);
  expect(unknown, 'write the time as a number, or count it by hand and add it to COUNTED').toEqual([]);
});

it('forgets nobody who has gone', () => {
  const files = new Set(turns.map(({ file }) => file));
  expect([...Object.keys(QUICK), ...Object.keys(COUNTED)].filter((file) => !files.has(file))).toEqual([]);
});
