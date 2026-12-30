/**
 * The first account of the operations console, or a way back in when nobody can log in any more. All other colleagues
 * are invited in the console itself. The accounts belong to the area of the console, which offers them as services.staff.
 */
import { z } from 'zod';
import type { StaffAccounts } from '../services/index.ts';
import type { CliCommand } from './command.ts';
import { UsageError, withServer } from './command.ts';

/** Returns a one-time password, or null when this version of the server has no console. */
export async function addOwner({ staff }: { staff?: StaffAccounts }, email: string): Promise<string | null> {
  if (!staff) return null;
  return (await staff.add({ email, role: 'owner' }, 'command line')).oneTimePassword;
}

export function readEmail([typed, ...rest]: readonly string[]): string {
  const email = z
    .email()
    .max(200)
    .safeParse((typed ?? '').normalize('NFKC').trim().toLowerCase());
  if (!email.success || rest.length) throw new UsageError('One email address is needed');
  return email.data;
}

export const createAdmin: CliCommand = {
  name: 'create-admin',
  takes: '<email>',
  about: 'Creates an owner of the operations console and prints a one-time password.',
  async run(args, { config: read, say, complain }) {
    const email = readEmail(args);
    const config = read();
    const password = await withServer(config, { complain }, (services) => addOwner(services, email));
    if (password === null) {
      complain('This version of the server has no accounts for the operations console');
      return 1;
    }
    say(`${email} may log in at ${config.local ? config.adminOrigin : `${config.adminOrigin}/admin/`}
One-time password, good for seven days: ${password}
The console then asks for a password of your own and links an authenticator app.`);
    return 0;
  },
};
