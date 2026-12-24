import { SAMPLES } from '../look/samples.ts';
import type { Cell } from '../page/sheet.ts';
import { PagePool } from './pages.ts';
import { savePicture } from './preview.ts';

/** Pictures of the words themselves, so that artists do not have to guess what "ruff" or "gauze" looks like. */
export async function drawVocabulary(topic: string, names: readonly string[], out: string, size: number): Promise<number> {
  const samples = SAMPLES[topic]?.();
  if (!samples) throw new Error(`Choose one of: ${Object.keys(SAMPLES).join(', ')}`);
  const wanted = names.length ? samples.filter((s) => names.includes(s.title)) : samples;
  if (!wanted.length) throw new Error(`There is nothing called ${names.join(', ')} in ${topic}`);
  const pool = await PagePool.open(3);
  try {
    let broken = 0;
    const cells = await Promise.all(
      wanted.map(async ({ title, look }): Promise<Cell> => {
        try {
          const file = await pool.run('creature', look, { id: title, mood: 'curious', trick: 'spin', height: 0.5 });
          return { title, glb: file.glb, shot: { clip: 'idle', at: 0, yaw: -20 }, note: `${file.info.triangles} triangles`, warnings: file.warnings };
        } catch (error) {
          broken++;
          return { title, shot: {}, errors: [(error as Error).message] };
        }
      }),
    );
    savePicture(out, await pool.run('sheet', { cells, columns: Math.min(6, cells.length), size }));
    return broken;
  } finally {
    await pool.close();
  }
}
