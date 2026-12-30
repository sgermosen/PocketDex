import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { type Cost, describeCost } from '../check/cost.ts';
import { error, type Problem } from '../check/problem.ts';
import { portraitOf } from '../look/portrait.ts';
import { KINDS, type Kind, type Look } from '../look/types.ts';
import type { BuiltFile } from '../page/main.ts';
import type { Cell } from '../page/sheet.ts';
import { CARD_COLUMNS, CARD_SIZE, card, everyoneOf, groundOf, near } from './card.ts';
import { Examiner } from './examine.ts';
import { completeLook, optionsFor } from './make.ts';
import { readIndex } from './output.ts';
import { PagePool } from './pages.ts';
import { OUTPUT, REPOSITORY } from './paths.ts';
import { allRecipes, findRecipe } from './recipes.ts';
import { loadWorld, type World } from './species.ts';

export interface PreviewOptions {
  /** build/preview/<first name>.png when left out. */
  out?: string;
  size?: number;
  angles: boolean;
  clips: boolean;
  /** One picture for each recipe with everything that has to be judged. */
  card: boolean;
  /** Between its family and its neighbours in the album. */
  near: boolean;
}

const MOST = 12;

interface Made {
  id: string;
  kind: Kind;
  file?: BuiltFile;
  look: Pick<Look, 'yaw' | 'portrait'>;
  problems: Problem[];
  cost?: Cost;
}

const outFor = (name: string): string => `${REPOSITORY}build/preview/${name.replace(/^.*\/|\.json$/g, '')}.png`;

const describe = ({ info, glb }: BuiltFile, cost: Cost | undefined): string =>
  `${Math.round((glb.length * 0.75) / 1024)} KB, ${info.joints} joints${cost ? `; ${describeCost(cost)}` : ''}`;

const messages = (problems: readonly Problem[], level: Problem['level']): string[] =>
  problems.filter((p) => p.level === level).map((p) => p.message);

const ANGLES: [string, { yaw: number; pitch?: number }][] = [
  ['front', { yaw: 0 }],
  ['from the left', { yaw: 48 }],
  ['side', { yaw: 90 }],
  ['back', { yaw: 180 }],
  ['from above', { yaw: 20, pitch: 42 }],
];

/** Moments that show whether a motion works: [clip, seconds]. */
const MOMENTS: [string, number][] = [
  ['idle', 1.3],
  ['happy', 0.12],
  ['happy', 0.36],
  ['misted', 0.4],
  ['misted', 1.5],
  ['misted', 2.6],
  ['trick', 0.35],
  ['trick', 0.7],
  ['trick', 1.05],
  ['trick', 1.4],
  ['walk', 0.25],
  ['walk', 0.75],
  ['sleep', 1.2],
  ['talk', 0.15],
  ['wave', 0.5],
  ['wave', 0.95],
];

const JUMPS: ReadonlySet<string> = new Set(['happy', 'misted', 'trick']);

function plan(made: readonly Made[], { angles, clips }: PreviewOptions): { cells: Cell[]; columns: number } {
  const cells: Cell[] = [];
  for (const { id, file, look, problems, cost } of made) {
    const { yaw } = portraitOf(look);
    if (!file) {
      cells.push({ title: id, shot: {}, errors: messages(problems, 'error') });
      continue;
    }
    const common = { glb: file.glb };
    const remarks = { note: describe(file, cost), warnings: messages(problems, 'warning') };
    if (angles) {
      ANGLES.forEach(([name, shot], i) => {
        cells.push({ ...common, title: i ? name : `${id}: ${name}`, shot, ...(i ? {} : remarks) });
      });
    }
    if (clips) {
      for (const [clip, at] of MOMENTS) {
        const room = JUMPS.has(clip) ? 1.35 : 1.1;
        cells.push({ ...common, title: `${id}: ${clip} ${at} s`, shot: { clip, at, yaw, room } });
      }
    }
    if (!angles && !clips) cells.push({ ...common, title: id, shot: { clip: 'idle', at: 0, yaw }, ...remarks });
  }
  const columns = angles ? ANGLES.length : clips ? 8 : Math.min(4, Math.max(1, cells.length));
  return { cells, columns };
}

/** Paths are relative to the folder in which the command was typed. */
export function savePicture(name: string, base64: string): string {
  const out = resolve(process.env.INIT_CWD ?? process.cwd(), name);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(base64, 'base64'));
  return out;
}

async function make(name: string, pool: PagePool, world: World, examiner: Examiner): Promise<Made> {
  try {
    const recipe = findRecipe(name);
    const problems = examiner.examine(recipe);
    if (problems.some((p) => p.level === 'error')) return { id: recipe.id, kind: recipe.kind, look: {}, problems };
    const look = completeLook(recipe);
    const file = await pool.run('model', look, optionsFor(recipe, world));
    return { id: recipe.id, kind: recipe.kind, file, look, problems, cost: examiner.costOf(recipe) };
  } catch (problem) {
    return { id: name, kind: 'creatures', look: {}, problems: [error((problem as Error).message)] };
  }
}

/** Stickers of the last build for everybody who was not made just now; who has none yet gets an empty place. */
function amongOthers(ids: readonly string[], made: readonly Made[]): Cell[] {
  const finished = readIndex();
  return ids.map((id): Cell => {
    const mine = made.find((m) => m.id === id);
    if (mine) {
      const errors = messages(mine.problems, 'error');
      return {
        title: id,
        shot: portraitOf(mine.look),
        ground: '#fff4c9',
        ...(mine.file ? { glb: mine.file.glb } : { errors }),
      };
    }
    const picture = KINDS.map((kind) => finished.get(`${kind}/${id}`)?.picture?.file).find(Boolean);
    if (!picture) return { title: id, shot: {}, note: 'not built yet', ground: '#cfcad2' };
    return { title: id, shot: {}, picture: readFileSync(OUTPUT + picture).toString('base64') };
  });
}

/** The finished stickers of a whole globe or festival next to each other. */
export async function previewGlobe(place: string, out = outFor(place)): Promise<number> {
  const [world, pool] = await Promise.all([loadWorld(), PagePool.open(1)]);
  try {
    const cells = amongOthers(everyoneOf(place, world), []);
    console.log(savePicture(out, await pool.run('sheet', { cells, columns: 10, size: 160 })));
    return 0;
  } finally {
    await pool.close();
  }
}

/** Builds the recipes and draws the exported files. Returns the number of broken recipes. */
export async function preview(names: readonly string[], options: PreviewOptions): Promise<number> {
  if (names.length > MOST) throw new Error(`At most ${MOST} recipes fit on one sheet`);
  const started = Date.now();
  const [world, pool] = await Promise.all([loadWorld(), PagePool.open(3)]);
  try {
    const examiner = await Examiner.open(world);
    // on a new computer nobody else is known, and a creature that looks like another one would not be noticed
    for (const recipe of allRecipes()) examiner.remember(recipe);
    const made = await Promise.all(names.map((name) => make(name, pool, world, examiner)));
    examiner.save();
    const sheets: { out: string; cells: Cell[]; columns: number; size: number }[] = [];
    if (options.card) {
      for (const m of made) {
        const { id, kind, file, look, problems, cost } = m;
        const cells = file
          ? card({
              id,
              glb: file.glb,
              look,
              thing: kind !== 'creatures',
              ground: groundOf(id, world),
              note: describe(file, cost),
              warnings: messages(problems, 'warning'),
            })
          : plan([m], options).cells;
        const out = made.length === 1 ? (options.out ?? outFor(id)) : outFor(id);
        sheets.push({ out, cells, columns: CARD_COLUMNS, size: options.size ?? CARD_SIZE });
      }
    }
    if (options.near) {
      const ids = [...new Set(made.flatMap(({ id }) => near(id, world)))];
      sheets.push({
        out: options.card ? outFor(`${made[0].id}-near`) : (options.out ?? outFor(`${made[0].id}-near`)),
        cells: amongOthers(ids, made),
        columns: 6,
        size: options.size ?? CARD_SIZE,
      });
    }
    if (!sheets.length)
      sheets.push({ out: options.out ?? outFor(names[0]), ...plan(made, options), size: options.size ?? 384 });
    const written: string[] = [];
    for (const { out, ...sheet } of sheets) written.push(savePicture(out, await pool.run('sheet', sheet)));
    for (const { id, file, problems, cost } of made) {
      if (file) console.log(`ok      ${id}: ${describe(file, cost)}`);
      for (const { level, message } of problems)
        console.log(`${level === 'error' ? 'ERROR  ' : 'warning'} ${id}: ${message}`);
    }
    console.log(
      `Compared with the outlines of ${examiner.outlines} creatures (${((Date.now() - started) / 1000).toFixed(1)} s)`,
    );
    for (const out of written) console.log(out);
    return made.filter((m) => !m.file).length;
  } finally {
    await pool.close();
  }
}
