/** Start of the command line tool. The commands are in cli/. */
import { runCli } from './cli/index.ts';
import { configOfThisMachine } from './environment.ts';

process.exitCode = await runCli(process.argv.slice(2), {
  config: configOfThisMachine,
  say: (text) => void process.stdout.write(`${text}\n`),
  complain: (text) => void process.stderr.write(`${text}\n`),
});
