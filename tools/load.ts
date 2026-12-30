/**
 * How many families does a server carry? Pretended phones with the real code of the app play with it, in real time:
 *
 *   npm run load -- doors   --server=http://localhost:18080                                two hundred strangers with wrong passwords
 *   npm run load -- guests  --server=http://localhost:18080                                thirty phones bring a whole game at once
 *   npm run load -- morning --server=http://localhost:18080 --families=100 --mail=http://localhost:18025
 *   npm run load -- walk    --server=http://localhost:18080 --families=100 --minutes=25 [--one-network]
 *   npm run load -- release --server=http://localhost:18080 --phones=2000 --minutes=10
 *   npm run load -- line    --server=http://localhost:18080 --families=1000 --minutes=5
 *
 * `morning` registers families and keeps them in .data/load, everything else takes them from there. All of it at once, with a server of its
 * own: sh infra/load.sh. Numbers and what they mean: infra/README.md, "More players".
 *
 * NEVER against a server that real families use. The tool stops when a proof that anybody can make is refused, as production does it.
 */
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { morning, networkOf, proveRehearsal, readFamilies, writeFamilies } from './load/families.ts';
import type { Playing } from './load/kinds.ts';
import { doors, guests, line, release, walk } from './load/kinds.ts';
import { watch } from './load/machine.ts';
import type { Result } from './load/report.ts';
import { Book, failures, limits, markdown, uses } from './load/report.ts';

const KINDS = ['doors', 'guests', 'morning', 'walk', 'release', 'line'] as const;
type Kind = (typeof KINDS)[number];

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    server: { type: 'string' },
    families: { type: 'string', default: '100' },
    minutes: { type: 'string' },
    phones: { type: 'string', default: '2000' },
    pace: { type: 'string', default: '2' },
    mail: { type: 'string' },
    'one-network': { type: 'boolean', default: false },
    /** Name of the project of Docker Compose whose containers are watched. */
    project: { type: 'string' },
    out: { type: 'string', default: join(fileURLToPath(new URL('..', import.meta.url)), '.data/load') },
  },
});

function stop(why: string): never {
  console.error(why);
  process.exit(2);
}
function whole(name: 'families' | 'minutes' | 'phones' | 'pace', text: string): number {
  const n = Number(text);
  return n > 0 ? n : stop(`--${name} has to be a number above 0`);
}

const kind = positionals[0] as Kind;
if (!KINDS.includes(kind) || !options.server)
  stop(`npm run load -- ${KINDS.join('|')} --server=http://localhost:18080. More at the top of tools/load.ts`);
const server = options.server.replace(/\/+$/, '');
const mail = options.mail?.replace(/\/+$/, '');

/** This computer, or a network that nobody can reach from outside. */
const isNear = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(new URL(server).host);
if (!isNear)
  stop(
    'Only a server on this computer or in the same private network: phones of real families never play there, and its front door believes the pretended networks. For a rented machine: infra/README.md, "More players"',
  );

const file = join(options.out, 'families.json');
const count = whole('families', options.families);
const minutes = whole('minutes', options.minutes ?? (kind === 'release' ? '10' : kind === 'line' ? '5' : '25'));
const phones = whole('phones', options.phones);
const oneNetwork = options['one-network'];
const book = new Book();
const began = Date.now();
const say = (text: string): void =>
  console.log(
    `${new Date().toISOString().slice(11, 19)}  ${kind}, minute ${Math.floor((Date.now() - began) / 60_000)}: ${text}`,
  );

async function play(): Promise<Pick<Result, 'title' | 'phones' | 'isRush'>> {
  const known = kind === 'walk' || kind === 'line' || kind === 'release' ? readFamilies(file, server) : null;
  const families = known?.families.slice(0, count) ?? [];
  if (known) await proveRehearsal({ server, network: networkOf(0), book: new Book() }, known.families[0]!.grownUp);
  if (known && kind !== 'release' && families.length < count)
    throw new Error(`Only ${families.length} families have registered. First a morning with --families=${count}`);
  const playing: Playing = { server, book, families, tz: known?.tz ?? 0, minutes, oneNetwork, say };
  const where = oneNetwork ? ', all behind one address' : '';
  switch (kind) {
    case 'doors':
      await doors(playing);
      return { title: 'Two hundred wrong passwords', phones: 200, isRush: true };
    case 'guests': {
      const phones = await guests(playing);
      return { title: `${phones} phones bring a whole game at the same moment`, phones, isRush: true };
    }
    case 'morning': {
      const pace = whole('pace', options.pace);
      const all = await morning({ server, book, families: count, pace, say, ...(mail ? { mail } : {}) });
      writeFamilies(file, all);
      return { title: `${count} families register, one every ${pace} seconds`, phones: count * 2 };
    }
    case 'walk':
      await walk(playing);
      return { title: `${count} families walk for ${minutes} minutes${where}`, phones: count * 2 };
    case 'release':
      await release(playing, phones, oneNetwork);
      return { title: `${phones} phones start within ${minutes} minutes${where}`, phones };
    case 'line':
      await line(playing);
      return { title: `${count} families sit together with open lines${where}`, phones: count * 2 };
  }
}

const health = (await (await fetch(`${server}/healthz`)).json()) as { version: string };
const watching = watch(options.project);
try {
  const played = await play();
  watching.stop();
  const result: Result = {
    ...played,
    version: process.env.LOAD_VERSION ?? health.version,
    startedAt: began,
    seconds: (Date.now() - began) / 1_000,
    book,
    samples: watching.samples,
  };
  const page = markdown(result);
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(join(options.out, 'report.md'), `${page}\n`);
  writeFileSync(
    join(options.out, `${new Date(began).toISOString().slice(0, 19).replaceAll(':', '-')}-${kind}.json`),
    JSON.stringify(
      {
        ...played,
        version: result.version,
        startedAt: began,
        seconds: result.seconds,
        requests: book.rows(),
        total: book.total(),
        commands: book.commands,
        refused: Object.fromEntries([...book.refused, ...book.gone]),
        lost: book.lost,
        failures: failures(result),
        limits: limits(result),
        uses: uses(watching.samples),
        samples: watching.samples,
      },
      null,
      1,
    ),
  );
  console.log(`\n${page}`);
  process.exit(failures(result).length ? 1 : 0);
} catch (error) {
  console.error(`\n${(error as Error).message}`);
  process.exit(1);
}
