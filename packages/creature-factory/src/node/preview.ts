import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import type { BuiltFile } from '../page/main.ts';
import type { Cell } from '../page/sheet.ts';
import { completeLook, makeCreature } from './make.ts';
import { PagePool } from './pages.ts';
import { findRecipe } from './recipes.ts';
import { loadSpecies } from './species.ts';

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
  error?: string;
}

const describe = ({ info, glb, warnings }: BuiltFile): Pick<Cell, 'note' | 'warnings'> => ({
  note: `${info.triangles.toLocaleString('en')} triangles, ${Math.round((glb.length * 0.75) / 1024)} KB, ${info.joints} joints`,
  warnings,
});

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

function plan(made: readonly Made[], { angles, clips }: PreviewOptions): { cells: Cell[]; columns: number } {
  const cells: Cell[] = [];
  for (const { id, file, yaw, error } of made) {
    if (!file) {
      cells.push({ title: id, shot: {}, errors: [error ?? 'could not be built'] });
      continue;
    }
    const common = { glb: file.glb };
    if (angles) {
      ANGLES.forEach(([name, shot], i) => {
        cells.push({ ...common, title: i ? name : `${id}: ${name}`, shot, ...(i ? {} : describe(file)) });
      });
    }
    if (clips) {
      for (const [clip, at] of MOMENTS) {
        cells.push({ ...common, title: `${id}: ${clip} ${at} s`, shot: { clip, at, yaw } });
      }
    }
    if (!angles && !clips) cells.push({ ...common, title: id, shot: { clip: 'idle', at: 0, yaw }, ...describe(file) });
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

/** Builds the recipes and draws the exported files on one sheet. Returns the number of broken recipes. */
export async function preview(names: readonly string[], options: PreviewOptions): Promise<number> {
  if (names.length > MOST) throw new Error(`At most ${MOST} recipes fit on one sheet`);
  const started = Date.now();
  const [species, pool] = await Promise.all([loadSpecies(), PagePool.open(3)]);
  try {
    const made = await Promise.all(
      names.map(async (name): Promise<Made> => {
        try {
          const recipe = findRecipe(name);
          const look = completeLook(recipe);
          const file = await makeCreature(pool, look, recipe.id, species.get(recipe.id));
          return { id: recipe.id, file, yaw: look.yaw ?? -18 };
        } catch (error) {
          return { id: name, yaw: 0, error: (error as Error).message };
        }
      }),
    );
    const sheet = await pool.run('sheet', { ...plan(made, options), size: options.size });
    const out = savePicture(options.out, sheet);
    for (const { id, file, error } of made) {
      if (!file) console.log(`ERROR   ${id}: ${error}`);
      else {
        console.log(`ok      ${id}: ${describe(file).note}`);
        for (const w of file.warnings) console.log(`warning ${id}: ${w}`);
      }
    }
    console.log(`${out} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
    return made.filter((m) => !m.file).length;
  } finally {
    await pool.close();
  }
}
