/** Fresh secrets for a new server, in the form of an .env file. Nothing is stored anywhere. */
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import type { CliCommand } from './command.ts';

export interface FreshKeys {
  DATA_KEYS: string;
  LOOKUP_KEY: string;
  PASSWORD_PEPPERS: string;
  /** Signs the list of 3D models and sounds. PKCS #8 in base64. */
  ASSET_PRIVATE_KEY: string;
  /** Checks it: the 32 raw bytes in base64, as the app and the console expect them. */
  ASSET_PUBLIC_KEY: string;
}

/** The date in the names tells later which key is the newest. */
export function freshKeys(now = new Date()): FreshKeys {
  const day = now.toISOString().slice(0, 10).replaceAll('-', '');
  const random = (): string => randomBytes(32).toString('base64');
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    DATA_KEYS: `d${day}:${random()}`,
    LOOKUP_KEY: random(),
    PASSWORD_PEPPERS: `p${day}:${random()}`,
    ASSET_PRIVATE_KEY: privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
    ASSET_PUBLIC_KEY: Buffer.from(publicKey.export({ format: 'jwk' }).x!, 'base64url').toString('base64'),
  };
}

export const keys: CliCommand = {
  name: 'keys',
  about: 'Prints a complete set of new secrets. It changes nothing.',
  async run(_, { say }) {
    const fresh = freshKeys();
    say(
      `# Secrets of the server. Keep a copy in a password manager: without DATA_KEYS all email addresses are lost.
DATA_KEYS=${fresh.DATA_KEYS}
LOOKUP_KEY=${fresh.LOOKUP_KEY}
PASSWORD_PEPPERS=${fresh.PASSWORD_PEPPERS}

# Key pair for 3D models and sounds. The private half belongs to the machine that builds them, never to the server.
# The public half is built into the app and the console.
ASSET_PRIVATE_KEY=${fresh.ASSET_PRIVATE_KEY}
ASSET_PUBLIC_KEY=${fresh.ASSET_PUBLIC_KEY}`,
    );
    return 0;
  },
};
