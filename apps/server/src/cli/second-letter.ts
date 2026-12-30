/**
 * For whoever reads our mailbox: a parent answers the letter about a yes, or writes when its link is too old. What to do
 * around it: docs/legal/SAFETY_CONCEPT.md, "A parent wants to delete".
 */
import type { CliCommand } from './command.ts';
import { withServer } from './command.ts';
import { readEmail } from './create-admin.ts';

export const secondLetter: CliCommand = {
  name: 'second-letter',
  takes: '<email>',
  about: 'Writes to this parent again, once for each child. The link in the letter deletes the profile.',
  async run(args, { config, say, complain }) {
    const address = readEmail(args);
    const letters = await withServer(config(), { complain }, ({ consents }) => consents.writeAgain(address));
    if (!letters) {
      complain(
        'Nobody with this address can be asked about a child: none is there, somebody else has said yes for it, the address was never confirmed, or this grown-up is paused for a danger',
      );
      return 1;
    }
    say(`Letters: ${letters}. They leave within ten minutes, but never earlier than a day after the yes`);
    return 0;
  },
};
