/**
 * Sends an Android bundle to a test track of Google Play. Written without any dependency, so that no third party
 * ever holds the key of the store account.
 *
 *   PLAY_SERVICE_ACCOUNT=/path/key.json node tools/release/play-upload.mjs \
 *     --package=com.example.mirabrilla --bundle=app-release.aab --track=internal [--notes=docs/store/notes]
 *
 * Only test tracks are possible here. The step to everybody is made by a person in the Play Console.
 * --notes is a folder with one text file per language: en-US.txt, es-419.txt (at most 500 characters each).
 */
import { createSign } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TRACKS = ['internal', 'alpha', 'beta'];
const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';

/**
 * What Google answers until a person has released the app for the first time. No page of Google says so, other developers do:
 * https://github.com/googlesamples/android-play-publisher-api/issues/47. Nobody has tried it with this project yet.
 */
const ONLY_DRAFTS = /only releases with status draft/i;

const base64url = (value) => Buffer.from(value).toString('base64url');

/** Signed statement "I am this service account", exchanged for an access token that lives one hour. */
export function signedStatement(account, now = Date.now()) {
  const seconds = Math.floor(now / 1000);
  const head = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: account.private_key_id }));
  const body = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: SCOPE,
      aud: account.token_uri,
      iat: seconds,
      exp: seconds + 3600,
    }),
  );
  const signature = createSign('RSA-SHA256').update(`${head}.${body}`).sign(account.private_key, 'base64url');
  return `${head}.${body}.${signature}`;
}

async function answer(response, step) {
  const text = await response.text();
  if (!response.ok) throw new Error(`Google Play refused "${step}" (${response.status}): ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : {};
}

export function readNotes(folder) {
  if (!folder || !existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith('.txt'))
    .map((file) => ({ language: basename(file, '.txt'), text: readFileSync(join(folder, file), 'utf8').trim() }))
    .map((note) => {
      if (note.text.length > 500) throw new Error(`Release note ${note.language} has more than 500 characters`);
      return note;
    });
}

export async function uploadBundle({
  account,
  packageName,
  bundle,
  track,
  notes = /** @type {{ language: string, text: string }[]} */ ([]),
  api = 'https://androidpublisher.googleapis.com',
}) {
  if (!TRACKS.includes(track)) throw new Error(`Track must be one of ${TRACKS.join(', ')}`);
  const token = await answer(
    await fetch(account.token_uri, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: signedStatement(account),
      }),
    }),
    'sign in',
  );
  const headers = { authorization: `Bearer ${token.access_token}` };
  const json = { ...headers, 'content-type': 'application/json' };
  const app = `androidpublisher/v3/applications/${encodeURIComponent(packageName)}`;

  const edit = await answer(await fetch(`${api}/${app}/edits`, { method: 'POST', headers: json, body: '{}' }), 'start');
  const upload = await answer(
    await fetch(`${api}/upload/${app}/edits/${edit.id}/bundles?uploadType=media`, {
      method: 'POST',
      headers: { ...headers, 'content-type': 'application/octet-stream' },
      body: bundle,
    }),
    'send bundle',
  );
  /** Puts the bundle on the track and closes the edit. */
  const release = async (status) => {
    const releases = [{ versionCodes: [String(upload.versionCode)], status, releaseNotes: notes }];
    await answer(
      await fetch(`${api}/${app}/edits/${edit.id}/tracks/${track}`, {
        method: 'PUT',
        headers: json,
        body: JSON.stringify({ track, releases }),
      }),
      'choose track',
    );
    await answer(
      await fetch(`${api}/${app}/edits/${edit.id}:commit`, { method: 'POST', headers: json }),
      'publish to testers',
    );
    return { version: upload.versionCode, draft: status === 'draft' };
  };
  try {
    return await release('completed');
  } catch (refusal) {
    if (!ONLY_DRAFTS.test(refusal.message)) throw refusal;
    return await release('draft');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const option = (name, fallback) =>
    process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
  const keyFile = process.env.PLAY_SERVICE_ACCOUNT;
  const packageName = option('package');
  const file = option('bundle');
  if (!keyFile || !packageName || !file) {
    console.error('Needs PLAY_SERVICE_ACCOUNT, --package and --bundle. See the top of this file.');
    process.exit(1);
  }
  const track = option('track', 'internal');
  const { version, draft } = await uploadBundle({
    account: JSON.parse(readFileSync(keyFile, 'utf8')),
    packageName,
    bundle: readFileSync(file),
    track,
    notes: readNotes(option('notes')),
  });
  console.log(
    draft
      ? `::warning::Version ${version} is only a draft on the track "${track}", no tester has it yet: Google wants a person for the first release. Play Console, Testing, this track, open the draft and release it.`
      : `Version ${version} is on the track "${track}".`,
  );
}
