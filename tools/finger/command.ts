/**
 * Plays the first day in the real Android app, with real touches and real steps. `npm run look -- finger` does it on a machine of GitHub.
 *   npx tsx tools/finger/command.ts --pack app.apk    puts the JavaScript of this folder into a finished app, without any test controls
 *   npx tsx tools/finger/command.ts --play app.apk    installs it on the emulator that is running, and plays
 * What is played: play.ts. The pictures: .shots/finger
 */
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dumped, fate, obituary, pack, revive, switchedOn, troubles } from '../parade.mjs';
import { hand } from './hand.ts';
import { ear, opensSessions, verdict } from './headphones.ts';
import { legs } from './legs.ts';
import { phone } from './phone.ts';
import { play } from './play.ts';
import { Player } from './player.ts';

const SHOTS = fileURLToPath(new URL('../../.shots/finger/', import.meta.url));
/** So often a phone is switched on that ends by itself. */
const LIVES = 3;

/** Without a phone nobody can go on where the day was, so it begins anew. */
async function days(apk: string): Promise<boolean> {
  const how = switchedOn();
  for (let life = 1; ; life++) {
    try {
      return await day(apk, life === 1 ? SHOTS : join(SHOTS, `life-${life}`));
    } catch (problem) {
      if (switchedOn()) throw problem;
      const why = obituary();
      console.log(`· The phone itself has ended (${(problem as Error).message.split('\n')[0]})${why && `: ${why}`}`);
      if (life === LIVES || !(await revive(how, SHOTS))) throw problem;
    }
  }
}

async function day(apk: string, shots: string): Promise<boolean> {
  const there = phone(apk);
  // one stream for everything: the memory of the phone holds only some minutes
  const log: string[] = [];
  const listens = spawn('adb', ['logcat', '-v', 'threadtime', '-T', '1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  createInterface({ input: listens.stdout }).on('line', (line) => log.push(line));
  const player = new Player(there, shots, await hand(), await legs());
  const unrepaired = opensSessions(readFileSync(apk));
  const listener = ear(there.app);
  const well = await play(player).finally(listener.stop);
  const headphones = verdict(await listener.end(log), unrepaired);
  player.hand.end();
  player.legs.end();
  listens.kill();
  const { all, old } = there.copies();
  console.log(`${old === 0 ? '  ·' : '✘'} the 3D engine has left ${all} copies of models, ${old} of them for too long`);
  console.log(`${headphones.well ? '  ·' : '✘'} ${headphones.words}`);

  for (const [what, where] of player.mute) player.say(`✘ ${what} has no name for a screen reader: ${where.join(', ')}`);
  const ends = log.filter((line) => fate(line, there.app, '') || dumped(line));
  const complaints = troubles(log.join('\n'));
  if (complaints.length)
    console.log(`\nWhat the app and the engine complained about:\n${complaints.slice(0, 40).join('\n')}`);
  const own = log.filter(
    (line) => /ReactNative|AndroidRuntime|MediaSessionStack| E /.test(line) || ends.includes(line),
  );
  writeFileSync(join(shots, 'log.txt'), `${own.map((line) => line.slice(0, 300)).join('\n')}\n`.slice(-1_500_000));
  return well && player.mute.size === 0 && old === 0 && headphones.well;
}

const [what, file] = process.argv.slice(2);
const apk = file && resolve(file);
if (!apk || !existsSync(apk) || !['--pack', '--play'].includes(what!)) {
  console.error('npx tsx tools/finger/command.ts --pack <app.apk>   or   --play <app.apk>');
  process.exitCode = 2;
} else if (what === '--pack') pack(apk, {});
else process.exit((await days(apk)) ? 0 : 1);
