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
import { boundsOf } from '../atlas/tile.ts';
import { PlainError } from '../lib/plain-error.ts';
import type { CliCommand } from './command.ts';
import { UsageError } from './command.ts';

/** So many in a row, and nobody is there. */
const MOST_FAILURES = 10;
/** A map service that has to start again is back within minutes. Without a rest ten questions into the void take less than a second. */
const REST_MS = 30_000;
/** So many without a single street, and the map service has read another region. */
const MOST_EMPTY = 100;

export interface Workshop {
  make(tile: Tile): Promise<AtlasPack>;
  store: PackStore;
  now(): number;
  /** A while without questions, when two in a row were not answered. */
  rest(): Promise<unknown>;
  /** Older squares are made again. Without it every square that is there is kept. */
  keepMs?: number;
}
/** Every square is in exactly one of them. */
export interface Tally {
  made: number;
  kept: number;
  failed: number;
  /** Nothing is in them, whether they are new or were here before. */
  empty: Tile[];
  /** Had streets before and have none now. */
  lost: Tile[];
}

export async function makeSquares(
  tiles: readonly Tile[],
  { make, store, now, rest, keepMs = Number.POSITIVE_INFINITY }: Workshop,
  say: (text: string) => void,
): Promise<Tally> {
  const tally: Tally = { made: 0, kept: 0, failed: 0, empty: [], lost: [] };
  let failures = 0;
  let withoutStreets = 0;
  let knowsStreets = false;
  /** A square that is here already and has streets. */
  let known: Tile | undefined;
  /** Saved after the first street only. With the wrong extract every town is empty, and the next run would keep it like that. */
  const sea: AtlasPack[] = [];

  async function saveSea(): Promise<void> {
    if (!knowsStreets && known) knowsStreets = !isEmpty(await make(known).catch(noAnswer));
    if (!knowsStreets)
      throw new PlainError(
        'The map service knows no streets here. Has it read the right extract? Nothing without streets was saved.\nOnly when these are a few small islands far out at sea: start again, every time it begins at another place.',
      );
    for (const pack of sea.splice(0)) await store.write(pack);
  }

  async function add(tile: Tile): Promise<void> {
    const old = await store.read(tile.id);
    // a date in the future comes from a machine with a wrong clock, and says nothing
    if (old && Math.abs(now() - old.fetchedAt) < keepMs) {
      if (isEmpty(old)) tally.empty.push(tile);
      else {
        tally.kept++;
        known = tile;
      }
      return;
    }
    if (failures > 1) await rest();
    const pack = await make(tile).catch((error: Error) => void say(`${tile.id} could not be made: ${error.message}`));
    failures = pack ? 0 : failures + 1;
    if (failures === MOST_FAILURES) noAnswer();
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
        tally.lost.push(tile);
        say(`${tile.id} had streets before and has none now. The old map stays`);
      } else {
        tally.empty.push(tile);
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
    say(`${count(i + 1)} done, ${count(left)} left, about ${still} to go`);
  }
  if (sea.length) await saveSea();
  return tally;
}

function noAnswer(): never {
  throw new PlainError('The map service does not answer. What is made stays: start again as soon as it does.');
}

const count = (n: number): string => n.toLocaleString('en');
const howLong = (ms: number): string => {
  const minutes = Math.ceil(ms / MINUTE);
  if (ms >= 2 * HOUR) return `${Math.round(ms / HOUR)} hours`;
  return minutes === 1 ? '1 minute' : `${minutes} minutes`;
};

/** Whether there is really nothing, only a person can see. Three are enough to look at, because the squares come in a random order. */
const onTheMap = (tiles: readonly Tile[]): string =>
  tiles
    .slice(0, 3)
    .map((tile) => {
      const [south, west, north, east] = boundsOf(tile, 0);
      return `  https://www.openstreetmap.org/#map=13/${((south + north) / 2).toFixed(3)}/${((west + east) / 2).toFixed(3)}`;
    })
    .join('\n');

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
  async run(args, { config, say, complain, wait = (ms) => sleep(ms) }) {
    const { outline, folder, edge, ...options } = readArguments(args);
    const make = squareMaker(
      { ...config().atlas, pauseMs: 0 },
      {
        // the pauses of the server do not keep a program alive, and here somebody watches
        wait(ms) {
          say(`The map service is busy. The next question in ${howLong(ms)}`);
          return wait(ms);
        },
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
    const { made, kept, failed, empty, lost } = await makeSquares(
      shuffled(tiles),
      { make, store, now: Date.now, rest: () => wait(REST_MS), ...options },
      say,
    );
    say(
      `${count(made)} made, ${count(kept)} kept, ${count(empty.length)} without anything in them: right on the open sea only`,
    );
    if (empty.length)
      say(
        `Is this the sea?\n${onTheMap(empty)}\nWhere there are streets in the middle, the map service has not read all of this country. How to go on: docs/DEPLOYMENT.md, section 2.5`,
      );
    if (lost.length)
      complain(
        `${count(lost.length)} had streets before and have none now. The old maps stay. Is there really nothing any more?\n${onTheMap(lost)}\nHow to go on: docs/DEPLOYMENT.md, section 2.5`,
      );
    if (failed) complain(`${count(failed)} could not be made. Start again: it makes only these.`);
    return failed || lost.length ? 1 : 0;
  },
};
