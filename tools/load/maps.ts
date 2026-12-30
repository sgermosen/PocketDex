/** The maps of a rehearsal: a few invented towns in a folder, in the form of the real ones. Started by infra/load.sh. */
import { packFolder } from '../../apps/server/src/atlas/index.ts';
import { inventTown } from '../../apps/server/src/atlas/synthetic/town.ts';
import { tileAt } from '../../apps/server/src/atlas/tile.ts';
import { isStarted } from '../started.mjs';

/** Each with four squares: neighbours ask for the same ones. */
export const TOWNS = 20;
export const squaresOf = (town: number): Array<{ x: string; y: string }> =>
  [0, 1, 2, 3].map((n) => ({ x: String(2_100 + town * 3 + (n & 1)), y: String(1_400 + town * 2 + (n >> 1)) }));

if (isStarted(import.meta.url)) {
  const folder = packFolder(process.argv[2]!);
  for (let town = 0; town < TOWNS; town++)
    for (const { x, y } of squaresOf(town)) await folder.write(await inventTown(tileAt(Number(x), Number(y))));
  console.log(`${TOWNS * 4} squares of invented towns are in the folder`);
}
