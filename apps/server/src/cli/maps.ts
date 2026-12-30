/**
 * Makes the maps of a whole country before the first family asks for them: docs/DEPLOYMENT.md, section 2.5. It can be stopped and started again
 * at any time, because a square that is there already stays as it is.
 */
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import type { AtlasPack } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import type { PackStore } from '../atlas/index.ts';
import { isEmpty, packFolder, squareMaker } from '../atlas/index.ts';
import { readOutline, squaresOf } from '../atlas/outline.ts';
import type { Tile } from '../atlas/tile.ts';
import { PlainError } from '../lib/plain-error.ts';
import type { CliCommand } from './command.ts';
import { UsageError } from './command.ts';

/** So many in a row, and nobody is there. */
const MOST_FAILURES = 10;
/** So many without a single street, and the map service has read another region. */
const MOST_EMPTY = 100;

export interface Workshop {
  make(tile: Tile): Promise<AtlasPack>;
  store: PackStore;
  now(): number;
  /** Older squares are made again. Without it every square that is there is kept. */
  keepMs?: number;
}
export interface Tally {
  made: number;
  kept: number;
  /** Made as well, but nothing is in them. */
  empty: number;
  failed: number;
}

export async function makeSquares(
  tiles: readonly Tile[],
  { make, store, now, keepMs = Number.POSITIVE_INFINITY }: Workshop,
  say: (text: string) => void,
): Promise<Tally> {
  const tally: Tally = { made: 0, kept: 0, empty: 0, failed: 0 };
  let failures = 0;
  let withoutStreets = 0;
  let knowsStreets = false;
  /** A square that is here already and has streets. */
  let known: Tile | undefined;
  /** Saved after the first street only. With the wrong extract every town is empty, and the next run would keep it like that. */
  const sea: AtlasPack[] = [];

  async function saveSea(): Promise<void> {
    if (!knowsStreets && known) knowsStreets = !isEmpty(await make(known));
    if (!knowsStreets)
      throw new PlainError(
        'The map service knows no streets here. Has it read the right extract? Nothing without streets was saved.\nOnly when these are a few small islands far out at sea: start again, every time it begins at another place.',
      );
    for (const pack of sea.splice(0)) await store.write(pack);
  }

  async function add(tile: Tile): Promise<void> {
    const old = await store.read(tile.id);
    if (old && now() - old.fetchedAt < keepMs) {
      tally.kept++;
      if (!isEmpty(old)) known = tile;
      return;
    }
    const pack = await make(tile).catch((error: Error) => void say(`${tile.id} could not be made: ${error.message}`));
    failures = pack ? 0 : failures + 1;
    if (failures === MOST_FAILURES)
      throw new PlainError('The map service does not answer. What is made stays: start again as soon as it does.');
    if (!pack) {
      tally.failed++;
      return;
    }
    if (!isEmpty(pack)) {
      knowsStreets = true;
      tally.made++;
      await store.write(pack);
    } else {
      withoutStreets++;
      if (old && !isEmpty(old)) {
        tally.failed++;
        say(`${tile.id} had streets before and has none now. The old map stays`);
      } else {
        tally.empty++;
        sea.push(pack);
      }
    }
    if (knowsStreets || withoutStreets >= MOST_EMPTY) await saveSea();
  }

  const start = now();
  let told = start;
  for (const [i, tile] of tiles.entries()) {
    await add(tile);
    if (now() - told < MINUTE) continue;
    told = now();
    const left = tiles.length - i - 1;
    const still = howLong((left * (now() - start)) / (i + 1));
    say(`${count(tally.made + tally.empty)} made, ${count(left)} left, about ${still} to go`);
  }
  if (sea.length) await saveSea();
  return tally;
}

const count = (n: number): string => n.toLocaleString('en');
const howLong = (ms: number): string =>
  ms < 2 * HOUR ? `${Math.ceil(ms / MINUTE)} minutes` : `${Math.round(ms / HOUR)} hours`;

/**
 * Not from west to east: the first hundred squares of Ireland are the Atlantic, and nobody would know yet whether the map service has the right
 * extract. It also makes the time that is still left honest, because towns and mountains are mixed.
 */
const shuffled = <T>(all: readonly T[]): T[] =>
  all
    .map((one) => ({ one, place: Math.random() }))
    .sort((a, b) => a.place - b.place)
    .map(({ one }) => one);

function readArguments(args: readonly string[]) {
  const options = { edge: { type: 'boolean' }, older: { type: 'string' } } as const;
  let typed: ReturnType<typeof parseArgs<{ options: typeof options; allowPositionals: true }>>;
  try {
    typed = parseArgs({ args: [...args], options, allowPositionals: true });
  } catch (error) {
    throw new UsageError((error as Error).message.split('. ')[0]);
  }
  const [outline, folder, ...more] = typed.positionals;
  const { edge = false, older } = typed.values;
  if (!outline || !folder || more.length) throw new UsageError('One outline and one folder are needed');
  if (older !== undefined && !/^\d+$/.test(older)) throw new UsageError('--older needs a number of days');
  // `npm run` changes the folder
  const from = process.env.INIT_CWD ?? '';
  return {
    outline: resolve(from, outline),
    folder: resolve(from, folder),
    edge,
    ...(older ? { keepMs: Number(older) * DAY } : {}),
  };
}

export const maps: CliCommand = {
  name: 'maps',
  takes: '<outline> <folder> [--edge] [--older <days>]',
  about: 'Makes all squares of the map of a country for ATLAS_PROVIDER=files. What is there already is kept.',
  async run(args, { config, say, complain }) {
    const { outline, folder, edge, ...rest } = readArguments(args);
    const make = squareMaker(
      { ...config().atlas, pauseMs: 0 },
      {
        // the pauses of the server do not keep a program alive
        wait: (ms) => sleep(ms),
        report: (level, message) => level === 'error' && complain(message),
      },
    );
    const text = await readFile(outline, 'utf8').catch((error: Error) => {
      throw new PlainError(`The outline cannot be read: ${error.message}`);
    });
    const squares = squaresOf(readOutline(text));
    const tiles = edge ? [...squares.inside, ...squares.edge] : squares.inside;
    say(`${basename(outline)}: ${count(tiles.length)} squares`);
    if (!edge && squares.edge.length)
      say(
        `${count(squares.edge.length)} more at the edge are left out: a map service that ends there would give a family half a town.\nIf it knows what lies behind the edge, because this is an island or its extract is larger, add --edge.`,
      );
    if (!tiles.length) throw new PlainError('There is nothing to make.');

    const { read, write } = packFolder(folder);
    const store: PackStore = {
      read,
      write: (pack) =>
        write(pack).catch((error: Error) => {
          throw new PlainError(`A map could not be saved: ${error.message}`);
        }),
    };
    const { made, kept, empty, failed } = await makeSquares(
      shuffled(tiles),
      { make, store, now: Date.now, ...rest },
      say,
    );
    say(
      `${count(made)} made, ${count(kept)} kept, ${count(empty)} without anything in them: right on the open sea only`,
    );
    if (failed) complain(`${count(failed)} could not be made. Start again: it makes only these.`);
    return failed ? 1 : 0;
  },
};
