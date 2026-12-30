/**
 * Plays the first day in the real Android app, with real touches and real steps. `npm run look -- finger` does it on a machine of GitHub.
 *   npx tsx tools/finger/command.ts --pack app.apk    puts the JavaScript of this folder into a finished app, without any test controls
 *   npx tsx tools/finger/command.ts --play app.apk    installs it on the emulator that is running, and plays
 * What is played: play.ts. The pictures: .shots/finger
 */
import { spawn } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { dumped, fate, pack, troubles } from '../parade.mjs';
import { hand } from './hand.ts';
import { legs } from './legs.ts';
import { phone } from './phone.ts';
import { play } from './play.ts';
import { Player } from './player.ts';

const SHOTS = fileURLToPath(new URL('../../.shots/finger/', import.meta.url));

async function day(apk: string): Promise<boolean> {
  const there = phone(apk);
  // one stream for everything: the memory of the phone holds only some minutes
  const log: string[] = [];
  const listens = spawn('adb', ['logcat', '-v', 'threadtime', '-T', '1'], { stdio: ['ignore', 'pipe', 'inherit'] });
  createInterface({ input: listens.stdout }).on('line', (line) => log.push(line));
  const player = new Player(there.app, SHOTS, await hand(), await legs());
  const well = await play(player, there);
  player.hand.end();
  player.legs.end();
  listens.kill();
  const { all, old } = there.copies();
  console.log(`${old === 0 ? '  ·' : '✘'} the 3D engine has left ${all} copies of models, ${old} of them for too long`);

  for (const [what, where] of player.mute) player.say(`✘ ${what} has no name for a screen reader: ${where.join(', ')}`);
  const ends = log.filter((line) => fate(line, there.app, '') || dumped(line));
  const complaints = troubles(log.join('\n'));
  if (complaints.length)
    console.log(`\nWhat the app and the engine complained about:\n${complaints.slice(0, 40).join('\n')}`);
  const own = log.filter((line) => /ReactNative|AndroidRuntime| E /.test(line) || ends.includes(line));
  writeFileSync(join(SHOTS, 'log.txt'), `${own.map((line) => line.slice(0, 300)).join('\n')}\n`.slice(-1_500_000));
  return well && player.mute.size === 0 && old === 0;
}

const [what, file] = process.argv.slice(2);
const apk = file && resolve(file);
if (!apk || !existsSync(apk) || !['--pack', '--play'].includes(what!)) {
  console.error('npx tsx tools/finger/command.ts --pack <app.apk>   or   --play <app.apk>');
  process.exitCode = 2;
} else if (what === '--pack') pack(apk, {});
else process.exit((await day(apk)) ? 0 : 1);
