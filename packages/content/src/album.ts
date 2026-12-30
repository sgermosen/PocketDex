/** What only the whole album can tell: is there room for one more, and does somebody have nearly this name already? For `npm run content:check`. */
import type { RawContent } from '@game/core';
import type { ContentProblem } from './validate.ts';

/** A family of two, a single and a legend. Their numbers stand in the album for ever, so there is no room for a fifth. */
const IN_A_FESTIVAL = 4;
/** So many letters may differ, and a child still reads the same name. */
const ALIKE = 2;

/** How many letters have to be changed, added or taken away until one word is the other. */
function lettersBetween(one: string, other: string): number {
  let row = Array.from({ length: other.length + 1 }, (_, i) => i);
  for (const [i, letter] of [...one].entries()) {
    const next = [i + 1];
    for (let j = 1; j <= other.length; j++)
      next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (letter === other[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[other.length]!;
}

export function albumProblems(raw: RawContent): ContentProblem[] {
  const problems: ContentProblem[] = [];
  for (const { id } of raw.events) {
    const n = raw.species.filter((s) => s.eventId === id).length;
    if (n !== IN_A_FESTIVAL)
      problems.push({
        level: 'error',
        where: `festival ${id}`,
        message: `has ${n} creatures instead of ${IN_A_FESTIVAL}. Somebody new needs a new globe or a new festival: docs/guides/ADD_A_CREATURE.md`,
      });
  }
  for (const [i, { id, name, line }] of raw.species.entries())
    for (const before of raw.species.slice(0, i))
      if (line !== before.line && lettersBetween(name.toLowerCase(), before.name.toLowerCase()) <= ALIKE)
        problems.push({
          level: 'warning',
          where: `creature ${id} name`,
          message: `"${name}" is nearly "${before.name}" (${before.id}): children will mix them up`,
        });
  return problems;
}
