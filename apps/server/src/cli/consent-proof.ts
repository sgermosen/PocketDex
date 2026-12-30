/**
 * For whoever reads our mailbox and finds "I never agreed". Shows what the database knows of this address and nothing else:
 * no name and no child. How to answer: docs/legal/SAFETY_CONCEPT.md, "A parent wants to delete".
 */
import brand from '../../../../brand.json' with { type: 'json' };
import { utcDay } from '../lib/clock.ts';
import { PROOF_DAYS } from '../services/consent-proofs.ts';
import type { KnownYes } from '../services/consents.ts';
import type { CliCommand } from './command.ts';
import { withServer } from './command.ts';
import { readEmail } from './create-admin.ts';

const line = ({ version, at, endedAt, own }: KnownYes): string =>
  [
    `Text ${version}: yes on ${utcDay(at)}`,
    endedAt === null ? 'stands until today' : `ended on ${utcDay(endedAt)}`,
    ...(own ? [] : ['said by another grown-up of the family, who had left']),
  ].join(', ');

export const consentProof: CliCommand = {
  name: 'consent-proof',
  takes: '<email>',
  about: 'Shows every yes for a child that belongs to this address: which text, from when and until when.',
  async run(args, { config, say, complain }) {
    const address = readEmail(args);
    const yeses = await withServer(config(), { complain }, ({ consents }) => consents.everyYesOf(address));
    if (yeses.length) say(`${yeses.map(line).join('\n')}\n\nDays are in UTC. The texts: ${brand.website}/consent/DATE`);
    else
      say(
        `Nothing is known. Nobody with this address has said yes for a child, the address was never confirmed, or it is more than ${PROOF_DAYS / 365} years ago`,
      );
    return 0;
  },
};
