/**
 * The game in a browser, only for automated tests and for people without a phone at hand:
 *   npm run web            serves it, reload the page after a change
 *   npm run export:web     writes it to dist-harness
 * `npm run playable` asks for "play": the same game for people, without the slow checks for programmers.
 * The flag EXPO_PUBLIC_HARNESS is set here and nowhere else, so that a store build can never contain test controls.
 */
import { spawn } from 'node:child_process';

const COMMANDS = {
  start: ['start', '--web'],
  export: ['export', '--platform', 'web', '--dev', '--no-minify', '--output-dir', 'dist-harness'],
  play: ['export', '--platform', 'web', '--output-dir', 'dist-harness'],
};
const [name = '', ...more] = process.argv.slice(2);
// a folder that is named by hand wins
const command = more.includes('--output-dir') ? COMMANDS[name]?.slice(0, -2) : COMMANDS[name];
if (!command) {
  console.error(`Use: node scripts/harness.mjs ${Object.keys(COMMANDS).join('|')} [options for expo]`);
  process.exit(1);
}
const child = spawn('npx', ['expo', ...command, ...more], {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_HARNESS: '1', EXPO_NO_TELEMETRY: '1', EXPO_OFFLINE: '1' },
  shell: process.platform === 'win32',
});
child.on('exit', (code) => process.exit(code ?? 1));
