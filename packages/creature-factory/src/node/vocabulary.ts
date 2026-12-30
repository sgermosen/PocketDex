import { DRAWERS } from '../kit/index.ts';
import { SAMPLES, type Sample } from '../look/samples.ts';
import type { Cell } from '../page/sheet.ts';
import { PagePool } from './pages.ts';
import { VOCABULARY } from './paths.ts';
import { savePicture } from './preview.ts';

/** Pictures of the words themselves, so that artists do not have to guess what "ruff" or "gauze" looks like. */
export async function drawVocabulary(
  topic: string,
  names: readonly string[],
  out: string,
  size: number,
): Promise<number> {
  const samples = SAMPLES[topic]?.();
  if (!samples) throw new Error(`Choose one of: ${Object.keys(SAMPLES).join(', ')}`);
  const wanted = names.length ? samples.filter((s) => names.includes(s.title)) : samples;
  if (!wanted.length) throw new Error(`There is nothing called ${names.join(', ')} in ${topic}`);
  const pool = await PagePool.open(3);
  try {
    return await draw(pool, wanted, out, size, 6);
  } finally {
    await pool.close();
  }
}

/** The kit is too large for one picture: about thirty parts on each. */
function kitSheets(): Sample[][] {
  const samples = SAMPLES.kit();
  const sheets: Sample[][] = [[]];
  for (const [, parts] of DRAWERS) {
    const own = samples.filter((s) => s.title in parts);
    if (sheets[sheets.length - 1].length + own.length > 36) sheets.push([]);
    sheets[sheets.length - 1].push(...own);
  }
  return sheets;
}

/** Names of the pictures in the guide and what they show. */
export function vocabularySheets(): [file: string, samples: Sample[]][] {
  return [
    ...kitSheets().map((samples, i): [string, Sample[]] => [`kit-${i + 1}.webp`, samples]),
    ...['paint', 'finish', 'eyes', 'mouths', 'outlines'].map((t): [string, Sample[]] => [`${t}.webp`, SAMPLES[t]()]),
  ];
}

/** Draws all pictures of the guide again. */
export async function writeVocabulary(): Promise<number> {
  const pool = await PagePool.open(3);
  try {
    let broken = 0;
    for (const [file, samples] of vocabularySheets()) broken += await draw(pool, samples, VOCABULARY + file, 192, 8);
    return broken;
  } finally {
    await pool.close();
  }
}

async function draw(
  pool: PagePool,
  samples: readonly Sample[],
  out: string,
  size: number,
  columns: number,
): Promise<number> {
  let broken = 0;
  const cells = await Promise.all(
    samples.map(async ({ title, look, yaw = -20 }): Promise<Cell> => {
      try {
        const { glb } = await pool.run('model', look, { kind: 'creature', id: title, height: 0.5 });
        return { title, glb, shot: { clip: 'idle', at: 0, yaw } };
      } catch (error) {
        broken++;
        return { title, shot: {}, errors: [(error as Error).message] };
      }
    }),
  );
  const plan = { cells, columns: Math.min(columns, cells.length), size };
  savePicture(out, await pool.run('sheet', plan, out.endsWith('.webp')));
  return broken;
}
