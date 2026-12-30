/**
 * The server's own tool. Every command is one file; to add one, write it and put it into COMMANDS.
 *
 *   npm run cli -w @game/server -- <command>     in the repository
 *   game <command>                               in the image, see infra/docker/game.sh
 */
import { explain } from '../environment.ts';
import type { CliCommand, Setting } from './command.ts';
import { UsageError } from './command.ts';
import { consentProof } from './consent-proof.ts';
import { createAdmin } from './create-admin.ts';
import { keys } from './keys.ts';
import { maps } from './maps.ts';
import { migrateDatabase } from './migrate.ts';
import { quietPlaces } from './quiet.ts';
import { reconcile } from './reconcile.ts';
import { secondLetter } from './second-letter.ts';
import { seedDemoFamily } from './seed-demo.ts';

export const COMMANDS: readonly CliCommand[] = [
  keys,
  migrateDatabase,
  reconcile,
  createAdmin,
  secondLetter,
  consentProof,
  maps,
  seedDemoFamily,
  quietPlaces,
];

const usage = ({ name, takes }: CliCommand): string => (takes ? `${name} ${takes}` : name);

function help(): string {
  const width = Math.max(...COMMANDS.map((c) => usage(c).length));
  return ['Commands:', ...COMMANDS.map((c) => `  ${usage(c).padEnd(width)}   ${c.about}`)].join('\n');
}

/** Returns the exit code: 0 good, 1 something is wrong, 2 the command was not understood. */
export async function runCli([name = 'help', ...args]: readonly string[], setting: Setting): Promise<number> {
  if (['help', '--help', '-h'].includes(name)) {
    setting.say(help());
    return 0;
  }
  const command = COMMANDS.find((c) => c.name === name);
  if (!command) {
    setting.complain(`There is no command "${name}".\n\n${help()}`);
    return 2;
  }
  try {
    return await command.run(args, setting);
  } catch (error) {
    if (error instanceof UsageError) {
      setting.complain(`${error.message}\nUsage: ${usage(command)}`);
      return 2;
    }
    setting.complain(explain(error));
    return 1;
  }
}
