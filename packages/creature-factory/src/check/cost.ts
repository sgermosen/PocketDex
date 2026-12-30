import { type Assembly, trianglesFor } from '../assemble.ts';
import type { Airbrush } from '../bake/airbrush.ts';
import { sharpnessOf } from '../bake/cells.ts';
import type { Feature } from '../bake/face.ts';
import { EXPRESSIONS } from '../bake/face.ts';
import { BUDGET, MOST_TRIANGLES } from '../budget.ts';
import type { Kind } from '../look/types.ts';
import { nameOf } from './parts.ts';
import { error, type Problem, percent, warning } from './problem.ts';

/** What the finished model costs, and what everybody has to give up for it. */
export interface Cost {
  /** 1 = as fine as the recipe says, simple figures get a little more. */
  detail: number;
  /** With all expressions. */
  triangles: number;
  /** What the body alone may have. */
  budget: number;
  /** The parts that take most of them. */
  most: [name: string, triangles: number][];
  /** 1 = every pattern is as sharp as it should be. */
  sharp: number;
  /** The parts that take most of the painted skin. */
  largest: string[];
}

/** Below this round things get corners. */
const COARSE = 0.3;
const BLURRED = 0.7;
const NAMED = 3;

export function costOf(
  assembly: Assembly,
  { features, brushes }: { features: readonly Feature[]; brushes: readonly Airbrush[] },
  kind: Kind,
): Cost {
  const by = new Map<string, number>();
  for (const piece of assembly.pieces) {
    const name = piece.group ?? nameOf(piece);
    by.set(name, (by.get(name) ?? 0) + piece.patch.triangles);
  }
  const faces = features.reduce((sum, { patch }) => sum + patch.triangles, 0);
  const solidFirst = [false, true].flatMap((clear) =>
    assembly.pieces.filter(({ finish }) => (finish.alpha !== undefined) === clear),
  );
  const { sharp, largest } = sharpnessOf(solidFirst, brushes, BUDGET[kind].skin);
  return {
    detail: assembly.quality,
    triangles: assembly.triangles + faces * (kind === 'creatures' ? EXPRESSIONS.length : 1),
    budget: trianglesFor(assembly.look, BUDGET[kind].triangles),
    most: [...by].sort((a, b) => b[1] - a[1]).slice(0, NAMED),
    sharp,
    largest: [...new Set(largest.map(nameOf))].slice(0, NAMED),
  };
}

const list = (names: readonly string[]): string => names.map((name) => `"${name}"`).join(', ');

/** In a few words, for whoever draws. */
export const describeCost = ({ detail, triangles, most, sharp }: Cost): string =>
  [
    `${triangles.toLocaleString('en')} triangles at ${percent(detail)} of the detail`,
    `most in ${most.map(([name, n]) => `${name} ${n.toLocaleString('en')}`).join(', ')}`,
    ...(sharp < 1 ? [`patterns ${percent(sharp)} sharp`] : []),
  ].join('; ');

export function tooMuch({ detail, triangles, budget, most, sharp, largest }: Cost): Problem[] {
  const problems: Problem[] = [];
  if (triangles > MOST_TRIANGLES) {
    problems.push(error(`${triangles} triangles: ${MOST_TRIANGLES} is the limit, faces included`));
  } else if (detail < COARSE) {
    problems.push(
      warning(
        `so many parts that all are built at ${percent(detail)} of their detail`,
        ` to fit into ${budget} triangles; most of them are in ${list(most.map(([name]) => name))}`,
      ),
    );
  }
  if (sharp < BLURRED) {
    problems.push(
      warning(`so many painted parts that patterns are ${percent(sharp)} sharp`, `; the largest are ${list(largest)}`),
    );
  }
  return problems;
}
