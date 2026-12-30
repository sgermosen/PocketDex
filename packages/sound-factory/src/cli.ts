/** npm run build -w @game/sound-factory, and a few tools for people who write music and sounds. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Problem } from './analyse.ts';
import { analyse, checkNotes, checkSound, MOST_BYTES } from './analyse.ts';
import { ALL_IDS, makeSounds, OUTPUT, SCRATCH, writeFolder } from './files/build.ts';
import type { Made } from './files/make.ts';
import { drawSound } from './files/pictures.ts';
import { fileName, isMusic } from './files/render.ts';
import type { AudioId, MusicId } from './ids.ts';
import { MUSIC } from './music/index.ts';
import { midiFile } from './score/midi.ts';
import { textScore } from './score/print.ts';

const HELP = `sound-factory: all music and sounds of the game, made from code

  build                    make everything that has changed, check it, write build/assets/audio
  listen <ids…>            make some sounds and pictures of them in packages/sound-factory/out/listen
  notes [ids…]             check the harmony of the scores, takes a second
  score <music id>         print a piece as text, with --parts flute,bass only some of its parts
  midi <music id> [file]   write a piece as a MIDI file for any music program

  --threads <n>            how many processor cores to use
  --fresh                  ignore what was made before`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    threads: { type: 'string' },
    fresh: { type: 'boolean', default: false },
    parts: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
const [command = 'help', ...rest] = positionals;
const threads = Math.max(1, Math.floor(Number(values.threads ?? availableParallelism() - 1)) || 1);
const say = (line: string): void => console.log(line);
const here = (path: string): string => relative(process.env.INIT_CWD ?? process.cwd(), path) || '.';

function idsFrom(names: readonly string[]): AudioId[] {
  const unknown = names.filter((name) => !(ALL_IDS as readonly string[]).includes(name));
  if (unknown.length) throw new Error(`No such sound: ${unknown.join(', ')}. The names are in src/ids.ts.`);
  return names as AudioId[];
}
function musicFrom(name: string | undefined): MusicId {
  const [id] = idsFrom(name ? [name] : []);
  if (!id || !isMusic(id)) throw new Error('Which piece? The names are in src/ids.ts, for example main-theme.');
  return id;
}
function report(problems: readonly Problem[]): void {
  for (const { id, text } of problems) console.error(`  ${id}: ${text}`);
  if (problems.length) {
    console.error(`${problems.length} problems. Look at a sound with: npm run listen -w @game/sound-factory -- <id>`);
    process.exitCode = 1;
  }
}
const lineOf = ({ id, variation, seconds, gainDb, bytes, sound }: Made): string =>
  [
    fileName(id, variation).padEnd(34),
    `${seconds.toFixed(2)} s`.padStart(8),
    `${(bytes / 1000).toFixed(0)} kB`.padStart(7),
    `${(isMusic(id) ? sound.loudness : sound.loudest).toFixed(1)} LUFS`.padStart(11),
    `${gainDb.toFixed(1)} dB`.padStart(9),
    `peak ${sound.peak.toFixed(1)}`.padStart(11),
    `sharp ${sound.harshness.toFixed(0)}`.padStart(10),
  ].join(' ');

async function build(): Promise<void> {
  const started = performance.now();
  const sounds = await makeSounds(ALL_IDS, { threads, fresh: values.fresh, say });
  const index = writeFolder(sounds);
  const all = [...sounds.values()].map(({ made }) => made);
  report(analyse(all, index));
  const bytes = all.reduce((sum, made) => sum + made.bytes, 0);
  const seconds = (performance.now() - started) / 1000;
  say(
    `${index.length} sounds in ${sounds.size} files, ${(bytes / 1e6).toFixed(1)} of ${MOST_BYTES / 1e6} MB, ` +
      `${seconds.toFixed(0)} s: ${here(OUTPUT)}`,
  );
}

async function listen(): Promise<void> {
  const folder = join(SCRATCH, 'listen');
  mkdirSync(folder, { recursive: true });
  const sounds = await makeSounds(idsFrom(rest), { threads, fresh: values.fresh });
  for (const [name, { made, file }] of sounds) {
    writeFileSync(join(folder, name), file);
    say(`${lineOf(made)}  ${here(await drawSound(join(folder, name)))}`);
    report(checkSound(made));
  }
  say(`Files: ${here(folder)}`);
}

async function run(): Promise<void> {
  switch (command) {
    case 'build':
      await build();
      break;
    case 'listen':
      await listen();
      break;
    case 'notes': {
      const problems = checkNotes(rest.length ? rest.map(musicFrom) : undefined);
      report(problems);
      if (!problems.length) say('All notes fit.');
      break;
    }
    case 'score':
      say(textScore(MUSIC[musicFrom(rest[0])].piece, values.parts ? { parts: values.parts.split(',') } : {}));
      break;
    case 'midi': {
      const id = musicFrom(rest[0]);
      const path = resolve(process.env.INIT_CWD ?? process.cwd(), rest[1] ?? `${id}.mid`);
      writeFileSync(path, midiFile(MUSIC[id].piece));
      say(here(path));
      break;
    }
    default:
      say(HELP);
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
