/**
 * Is everything there that a real release needs? Asked in the first minute, because an answer after two hours of building costs an evening.
 * Names every secret and variable that is missing or cannot be right, all in one go, and never shows what is in them.
 *
 *   node tools/release/ready.mjs both|android|ios TRACK        reads the environment, see .github/workflows/release.yml
 */
import { execFileSync } from 'node:child_process';
import { createPrivateKey, createPublicKey } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** What stands before the 32 secret bytes of an Ed25519 key in PKCS 8. */
const CONTAINER = Buffer.from('302e020100300506032b657004220420', 'hex');

const matches = (pattern, hint) => (text) => (pattern.test(text) ? '' : hint);
const works = (hint, attempt) => (text) => {
  try {
    return attempt(text) ? '' : hint;
  } catch {
    return hint;
  }
};
/** A line break at the end is easy to copy and hard to see. Passwords and numbers with one are wrong ones. */
const word = (more = () => '') => Object.assign((text) => more(text), { oneWord: true });

const ADDRESS = word(
  matches(/^https:\/\/(?!.*\bexample\.(com|org)\b)/, 'has to begin with https:// and be your own server'),
);
const VARIABLE = 'variable of the repository, 3.6';

/** Name, where it comes from in docs/DEPLOYMENT.md, and what is wrong with it. */
const ALWAYS = [
  ['API_URL', VARIABLE, ADDRESS],
  ['ASSET_PUBLIC_KEY', VARIABLE, word()],
  ['ASSET_SIGNING_KEY', '3.5', works('is no key for models', publicHalf)],
];
const STORES = {
  android: [
    ['GOOGLE_CLOUD_PROJECT', VARIABLE, word(matches(/^\d+$/, 'is the number of the project, not its name'))],
    ['ANDROID_KEYSTORE_BASE64', '3.5', () => ''],
    ['ANDROID_KEYSTORE_PASSWORD', '3.5', word()],
    ['ANDROID_KEY_ALIAS', '3.5', word()],
    ['ANDROID_KEY_PASSWORD', '3.5', word()],
    [
      'PLAY_SERVICE_ACCOUNT',
      '3.3, line 10',
      works('is not the whole .json file of the service account', (text) => {
        const account = JSON.parse(text);
        return account.client_email && account.token_uri && createPrivateKey(account.private_key);
      }),
    ],
  ],
  ios: [
    ['APPLE_TEAM_ID', '3.2, line 3', word(matches(/^[A-Z0-9]{10}$/, 'has 10 letters and numbers'))],
    ['APP_STORE_KEY_ID', '3.2, line 8', word()],
    ['APP_STORE_ISSUER_ID', '3.2, line 8', word()],
    [
      'APP_STORE_PRIVATE_KEY',
      '3.2, line 8',
      works('is not the whole .p8 file, with its first and last line', (text) => createPrivateKey(text)),
    ],
  ],
};
/** Your own team may see drafts of the legal texts, everybody else reads who we are. */
const OUTSIDE = [
  ['OPERATOR_ENV', '6.4', matches(/^OPERATOR_NAME=./m, 'is everything that stands in infra/operator.env, filled in')],
];

/** The public half of a key that signs models, the way the apps have it built in. */
function publicHalf(secret) {
  const seed = Buffer.from(secret.trim(), 'base64');
  if (seed.length !== 32 && !secret.includes('PRIVATE KEY')) throw new Error('32 bytes');
  const key = secret.includes('PRIVATE KEY')
    ? createPrivateKey(secret.replaceAll('\\n', '\n'))
    : createPrivateKey({ key: Buffer.concat([CONTAINER, seed]), format: 'der', type: 'pkcs8' });
  return createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64');
}

/** Opens the upload key with its password, as Gradle will do. The password never stands in the list of processes. */
function opens(environment) {
  const folder = mkdtempSync(join(tmpdir(), 'release-ready-'));
  try {
    const file = join(folder, 'upload.keystore');
    writeFileSync(file, Buffer.from(environment.ANDROID_KEYSTORE_BASE64, 'base64'), { mode: 0o600 });
    const password = ['-storepass:env', 'ANDROID_KEYSTORE_PASSWORD'];
    execFileSync('keytool', ['-list', '-keystore', file, ...password, '-alias', environment.ANDROID_KEY_ALIAS], {
      env: { ...process.env, ...environment },
      stdio: 'ignore',
    });
    return true;
  } catch (error) {
    return error.code === 'ENOENT'; // no Java on this machine: the build will say it
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** Everything that would stop the release later, one sentence each. */
export function missing(environment, { platforms = 'both', track = 'internal', brand }) {
  const android = platforms !== 'ios';
  const ios = platforms !== 'android';
  const wanted = [
    ...ALWAYS,
    ...(android ? STORES.android : []),
    ...(ios ? STORES.ios : []),
    ...(track === 'internal' ? [] : OUTSIDE),
  ];
  const faults = new Map();
  for (const [name, place, wrong] of wanted) {
    const text = environment[name] ?? '';
    if (!text.trim()) faults.set(name, `is missing (${place})`);
    else if (text.startsWith(`${name}=`))
      faults.set(name, `begins with its own name. Only what stands behind "${name}=" belongs there`);
    else if (wrong.oneWord && /\s/.test(text))
      faults.set(name, 'has a line break or a space in it. Paste it again without');
    else if (wrong(text)) faults.set(name, `${wrong(text)} (${place})`);
  }
  const good = (...names) => names.every((name) => !faults.has(name));
  if (good('ASSET_PUBLIC_KEY', 'ASSET_SIGNING_KEY')) {
    const pair = works('fault', (secret) => publicHalf(secret) === environment.ASSET_PUBLIC_KEY);
    if (pair(environment.ASSET_SIGNING_KEY))
      faults.set(
        'ASSET_PUBLIC_KEY',
        'and ASSET_SIGNING_KEY are not a pair: both come from the same call of "keys" (3.5)',
      );
  }
  if (
    android &&
    good('ANDROID_KEYSTORE_BASE64', 'ANDROID_KEYSTORE_PASSWORD', 'ANDROID_KEY_ALIAS') &&
    !opens(environment)
  )
    faults.set(
      'ANDROID_KEYSTORE_BASE64',
      'does not open with ANDROID_KEYSTORE_PASSWORD, or has no key called ANDROID_KEY_ALIAS (3.5)',
    );
  const examples = [
    ...(android ? [['android.package', brand.android.package]] : []),
    ...(ios ? [['ios.bundleId', brand.ios.bundleId]] : []),
    ['website', brand.website],
    ['supportEmail', brand.supportEmail],
  ].filter(([, value]) => /\bexample\b/.test(value));
  if (examples.length)
    faults.set('brand.json', `still has the example in ${examples.map(([name]) => name).join(', ')} (section 4)`);
  return [...faults].map(([name, fault]) => `${name} ${fault}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [platforms, track] = process.argv.slice(2);
  const brand = JSON.parse(readFileSync(new URL('../../brand.json', import.meta.url), 'utf8'));
  const faults = missing(process.env, { platforms, track, brand });
  for (const fault of faults) console.log(`::error title=Not ready to send::${fault}`);
  if (faults.length) {
    console.log('The numbers in brackets are sections of docs/DEPLOYMENT.md. Nothing was built and nothing was sent.');
    process.exit(1);
  }
  console.log('Everything is there. Whether the stores accept it, only they can say.');
}
