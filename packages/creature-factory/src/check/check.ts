import { Assembly, assembleWithin, type Piece, TRIANGLES } from '../assemble.ts';
import { facePatches } from '../bake/face.ts';
import { inherit } from '../look/inherit.ts';
import type { Kind, Look } from '../look/types.ts';
import { hexToRgb, makePalette, type Rgb } from '../paint/color.ts';
import { buildSkeleton, MOST_JOINTS } from '../rig/skeleton.ts';
import { inspect } from './inspect.ts';
import { likeness, type Silhouette, silhouette } from './likeness.ts';
import { NameCheck } from './names.ts';
import { error, type Problem, warning } from './problem.ts';

export interface CheckOptions {
  kind?: Kind;
  /** Finds the recipe that this one extends. */
  find?: (id: string) => Look | undefined;
  /** Colours of the species on cards and in lists; the model should look like it belongs to them. */
  tint?: readonly string[];
  /** Outlines of other recipes, to find bodies that are too similar. Leave out its own relatives. */
  others?: ReadonlyMap<string, Silhouette>;
}

export interface Examination {
  problems: Problem[];
  /** Missing when the recipe cannot be built. */
  silhouette?: Silhouette;
}

/** Geometry for a check is built coarsely. */
const SKETCH = 0.6;
const TOO_SIMILAR = 0.93;

/** Limits of a finished model, with all eight expressions of a creature. */
const MOST_TRIANGLES = 12_000;
const MANY_TRIANGLES: Record<Kind, number> = { creatures: 10_000, props: 4_500, avatar: 3_500 };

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
    problems.push(
      ...inspect(assembly, facePatches(assembly, makePalette(look.pal))),
      ...budgets(assembly, kind),
      ...finished(look, kind),
    );
    if (tint) problems.push(...colours(look, tint));
    const outline = silhouette(assembly);
    if (others) problems.push(...twins(id, outline, others));
    return { problems, silhouette: outline };
  } catch (problem) {
    return { problems: [...problems, error((problem as Error).message)] };
  }
}

/** Recipes with nearly the same outline: a family album in which everybody looks alike is boring. */
export function twins(id: string, outline: Silhouette, others: ReadonlyMap<string, Silhouette>): Problem[] {
  return [...others].flatMap(([other, its]) => {
    const alike = other === id ? 0 : likeness(outline, its);
    return alike > TOO_SIMILAR
      ? [warning(`its outline is ${Math.round(alike * 100)} % the same as "${other}": change the body`)]
      : [];
  });
}

/** Messages for one recipe, for the content check, the preview and the build. */
export const checkLook = (json: unknown, id: string, options?: CheckOptions): Problem[] =>
  examineLook(json, id, options).problems;

function budgets(assembly: Assembly, kind: Kind): Problem[] {
  const problems: Problem[] = [];
  // a grid of half the detail has about a quarter to a third of the triangles
  const full = assembly.triangles / SKETCH ** 1.7;
  const wanted = TRIANGLES[kind];
  if (full > wanted * 6) {
    problems.push(error(`far too many parts: about ${Math.round(full / 1000)},000 triangles instead of ${wanted}`));
  } else if (full > wanted * 3.2) {
    problems.push(warning(`very many parts: all of them are built coarsely to fit into ${wanted} triangles`));
  }
  if (assembly.pieces.length > 160) problems.push(error(`${assembly.pieces.length} parts: 160 is the limit`));
  if (kind !== 'creatures') return problems;
  const { merged } = buildSkeleton(assembly);
  if (merged.length) {
    const names = new Set(merged.map((bone) => partOf(assembly, bone)));
    problems.push(
      warning(
        `more moving parts than the ${MOST_JOINTS} joints allow; these will stand still: ${[...names].join(', ')}. ` +
          'Take "move" away from small parts, or use fewer "chain" joints',
      ),
    );
  }
  const { size } = assembly.fit.face;
  if (assembly.look.face && size / (assembly.top - assembly.base) < 0.055) {
    problems.push(warning('the eyes are tiny: on a phone the face cannot be read'));
  }
  return problems;
}

/** What only the finished model shows: bones that do not exist, colours that the kit has made, all triangles. */
function finished(look: Look, kind: Kind): Problem[] {
  const assembly = assembleWithin(look, TRIANGLES[kind]);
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
  if (found.size) return [...found].map(error);
  const face = facePatches(assembly, color).reduce((sum, { patch }) => sum + patch.triangles, 0);
  const triangles = assembly.triangles + face * (kind === 'creatures' ? 8 : 1);
  if (triangles > MOST_TRIANGLES) return [error(`${triangles} triangles: ${MOST_TRIANGLES} is the limit`)];
  return triangles > MANY_TRIANGLES[kind] ? [warning(`${triangles} triangles are many: fewer small parts`)] : [];
}

/** Nameless joints are called after the part that they move. */
function partOf({ pieces }: Assembly, bone: string): string {
  if (!/^(joint|chain)\d/.test(bone)) return bone.replace(/_\d+$/, '');
  const piece = pieces.find((p) => p.bone === bone || p.chain?.includes(bone));
  return piece?.group ?? piece?.name ?? piece?.spec.shape ?? bone;
}

const hueDistance = (a: Rgb, b: Rgb): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** The first tint of the species should be found somewhere in the palette. */
function colours(look: Look, [main]: readonly string[]): Problem[] {
  const wanted = hexToRgb(main);
  const nearest = Math.min(...Object.values(look.pal).map((c) => hueDistance(hexToRgb(c), wanted)));
  return nearest > 0.42
    ? [warning(`no colour of the palette is close to ${main}, the colour of this creature on its card`)]
    : [];
}
