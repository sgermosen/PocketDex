import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { BuiltFile } from '../page/main.ts';
import type { Cell } from '../page/sheet.ts';
import { error, type Problem } from '../check/problem.ts';
import { Examiner } from './examine.ts';
import { completeLook, optionsFor } from './make.ts';
import { PagePool } from './pages.ts';
import { findRecipe } from './recipes.ts';
import { loadWorld, type World } from './species.ts';

export interface PreviewOptions {
  out: string;
  size: number;
  angles: boolean;
  clips: boolean;
}

const MOST = 12;

interface Made {
  id: string;
  file?: BuiltFile;
  yaw: number;
  problems: Problem[];
}

const describe = ({ info, glb }: BuiltFile): string =>
  `${info.triangles.toLocaleString('en')} triangles, ${Math.round((glb.length * 0.75) / 1024)} KB, ${info.joints} joints`;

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
  for (const { id, file, yaw, problems } of made) {
    if (!file) {
      cells.push({ title: id, shot: {}, errors: messages(problems, 'error') });
      continue;
    }
    const common = { glb: file.glb };
    const remarks = { note: describe(file), warnings: messages(problems, 'warning') };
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

async function make(
  name: string,
  pool: PagePool,
  world: World,
  examiner: Examiner,
): Promise<Made> {
  try {
    const recipe = findRecipe(name);
    const problems = examiner.examine(recipe);
    if (problems.some((p) => p.level === 'error')) return { id: recipe.id, yaw: 0, problems };
    const look = completeLook(recipe);
    const file = await pool.run('model', look, optionsFor(recipe, world));
    return { id: recipe.id, file, yaw: look.yaw ?? -18, problems };
  } catch (problem) {
    return { id: name, yaw: 0, problems: [error((problem as Error).message)] };
  }
}

/** Builds the recipes and draws the exported files on one sheet. Returns the number of broken recipes. */
export async function preview(names: readonly string[], options: PreviewOptions): Promise<number> {
  if (names.length > MOST) throw new Error(`At most ${MOST} recipes fit on one sheet`);
  const started = Date.now();
  const [world, pool] = await Promise.all([loadWorld(), PagePool.open(3)]);
  try {
    const examiner = await Examiner.open(world);
    const made = await Promise.all(names.map((name) => make(name, pool, world, examiner)));
    examiner.save();
    const sheet = await pool.run('sheet', { ...plan(made, options), size: options.size });
    const out = savePicture(options.out, sheet);
    for (const { id, file, problems } of made) {
      if (file) console.log(`ok      ${id}: ${describe(file)}`);
      for (const { level, message } of problems) console.log(`${level === 'error' ? 'ERROR  ' : 'warning'} ${id}: ${message}`);
    }
    console.log(`${out} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    return made.filter((m) => !m.file).length;
  } finally {
    await pool.close();
  }
}
