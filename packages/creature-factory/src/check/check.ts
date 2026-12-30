import { Assembly, assembleWithin, type Piece, trianglesFor } from '../assemble.ts';
import { planFaces } from '../bake/face.ts';
import { BUDGET } from '../budget.ts';
import { inherit } from '../look/inherit.ts';
import { portraitOf } from '../look/portrait.ts';
import type { Kind, Look } from '../look/types.ts';
import { hexToRgb, makePalette, type Rgb } from '../paint/color.ts';
import { buildSkeleton, MOST_JOINTS } from '../rig/skeleton.ts';
import { type Cost, costOf, tooMuch } from './cost.ts';
import { undecided } from './decided.ts';
import { faces } from './face.ts';
import { inspect } from './inspect.ts';
import { likeness, type Silhouette, silhouette } from './likeness.ts';
import { moving } from './moving.ts';
import { NameCheck } from './names.ts';
import { partOf } from './parts.ts';
import { error, type Problem, warning } from './problem.ts';

export interface CheckOptions {
  kind?: Kind;
  /** Finds the recipe that this one extends. */
  find?: (id: string) => Look | undefined;
  /** Colours of the species on cards and in lists; the model should look like it belongs to them. */
  tint?: readonly string[];
  /** Feeling and signature trick of the species: they decide how it moves. */
  mood?: string;
  trick?: string;
  /** A boat: it lies in the water. */
  onWater?: boolean;
  /** Outlines of other recipes, to find bodies that are too similar. Leave out its own relatives. */
  others?: ReadonlyMap<string, Silhouette>;
}

export interface Examination {
  /** Everything, also what the recipe calls "meant": see `undecided`. */
  problems: Problem[];
  /** Missing when the recipe cannot be built, like all that follows. */
  silhouette?: Silhouette;
  cost?: Cost;
}

/** Geometry for a check is built coarsely. */
const SKETCH = 0.6;
const TOO_SIMILAR = 0.93;

/** Everything a recipe can be told without a browser. Never throws. */
export function examineLook(json: unknown, id: string, options: CheckOptions = {}): Examination {
  const { kind = 'creatures', find, tint, others } = options;
  if (json === null || typeof json !== 'object' || Array.isArray(json)) {
    return { problems: [error('A recipe is one JSON object: {"pal": {...}, "parts": [...], "face": {...}}')] };
  }
  let look = json as Look;
  const problems: Problem[] = [];
  if (look.id !== undefined && look.id !== id)
    problems.push(error(`"id" is "${look.id}", but the file is called "${id}"`));
  if (look.extends) {
    if (!find) return { problems };
    try {
      look = inherit(look, find);
    } catch (problem) {
      return { problems: [...problems, error((problem as Error).message)] };
    }
  }
  problems.push(...new NameCheck(look as unknown as Record<string, unknown>).run(kind === 'creatures'));
  if (problems.some((p) => p.level === 'error')) return { problems };
  try {
    const assembly = new Assembly(look, SKETCH);
    const { features } = planFaces(assembly, makePalette(look.pal));
    const solid = assembly.pieces.filter((p) => p.finish.alpha === undefined);
    problems.push(
      ...inspect(assembly, options.onWater ?? false),
      ...faces(solid, features, portraitOf(look).yaw),
      ...limits(assembly, kind),
    );
    if (tint) problems.push(...colours(look, tint));
    const outline = silhouette(assembly);
    if (others) problems.push(...twins(id, outline, others));
    const { cost, problems: more } = finished(look, options);
    return { problems: [...problems, ...more], silhouette: outline, cost };
  } catch (problem) {
    return { problems: [...problems, error((problem as Error).message)] };
  }
}

/** Recipes with nearly the same outline: a family album in which everybody looks alike is boring. */
export function twins(id: string, outline: Silhouette, others: ReadonlyMap<string, Silhouette>): Problem[] {
  return [...others].flatMap(([other, its]) => {
    const alike = other === id ? 0 : likeness(outline, its);
    return alike > TOO_SIMILAR
      ? [warning(`its outline is ${Math.round(alike * 100)} % the same as "${other}"`, ': change the body')]
      : [];
  });
}

/** Messages for one recipe that nobody has decided about. */
export const checkLook = (json: unknown, id: string, options?: CheckOptions): Problem[] =>
  undecided(examineLook(json, id, options).problems, (json as Look | null)?.meant);

function limits(assembly: Assembly, kind: Kind): Problem[] {
  const problems: Problem[] = [];
  // a grid of half the detail has about a quarter to a third of the triangles
  const full = assembly.triangles / SKETCH ** 1.7;
  const wanted = trianglesFor(assembly.look, BUDGET[kind].triangles);
  if (full > wanted * 6) {
    problems.push(error(`far too many parts: about ${Math.round(full / 1000)},000 triangles instead of ${wanted}`));
  }
  if (assembly.pieces.length > 160) problems.push(error(`${assembly.pieces.length} parts: 160 is the limit`));
  if (kind !== 'creatures') return problems;
  const { merged } = buildSkeleton(assembly);
  if (merged.length) {
    const names = new Set(merged.map((bone) => partOf(assembly, bone)));
    problems.push(
      warning(
        `more moving parts than the ${MOST_JOINTS} joints allow; these will stand still: ${[...names].join(', ')}`,
        '. Take "move" away from small parts, or use fewer "chain" joints',
      ),
    );
  }
  const { size } = assembly.fit.face;
  if (assembly.look.face && size / (assembly.top - assembly.base) < 0.055) {
    problems.push(warning('the eyes are tiny', ': on a phone the face cannot be read'));
  }
  return problems;
}

/** What only the finished model shows: bones that do not exist, colours that the kit has made, what it costs and how it moves. */
function finished(
  look: Look,
  { kind = 'creatures', mood, trick }: CheckOptions,
): Pick<Examination, 'problems' | 'cost'> {
  const assembly = assembleWithin(look, BUDGET[kind].triangles);
  const color = makePalette(look.pal);
  const { indexOf } = buildSkeleton(assembly);
  const found = new Set<string>();
  const attempt = ({ group, name }: Piece, work: () => unknown): void => {
    try {
      work();
    } catch (problem) {
      found.add(`${group ?? name}: ${(problem as Error).message}`);
    }
  };
  for (const piece of assembly.pieces) {
    const { bone, spec } = piece;
    const { c, side, bands = [], paint = [] } = spec;
    if (bone) attempt(piece, () => indexOf(bone));
    for (const ref of [c, side, ...bands.map((band) => band[2]), ...paint.flatMap((p) => [p.c, p.cs])].flat())
      if (typeof ref === 'string') attempt(piece, () => color(ref));
  }
  if (found.size) return { problems: [...found].map(error) };
  const plan = planFaces(assembly, color);
  const cost = costOf(assembly, plan, kind);
  const nature = { alive: kind === 'creatures', mood, trick };
  return { problems: [...tooMuch(cost), ...moving(assembly, plan.features, nature)], cost };
}

const hueDistance = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The first tint of the species should be found somewhere in the palette. */
function colours(look: Look, [main]: readonly string[]): Problem[] {
  const wanted = hexToRgb(main);
  const nearest = Math.min(...Object.values(look.pal).map((c) => hueDistance(hexToRgb(c), wanted)));
  return nearest > 0.42
    ? [warning(`no colour of the palette is close to ${main}`, ', the colour of this creature on its card')]
    : [];
}
