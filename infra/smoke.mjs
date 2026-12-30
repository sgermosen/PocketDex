/**
 * Does this server work? Asks it the same way as the app does. Needs only Node 22 or newer, no installation.
 *
 *   node infra/smoke.mjs https://play.example.com                      looks only, safe for production
 *   node infra/smoke.mjs https://play.example.com --packs KEY          also wants all models. KEY is ASSET_PUBLIC_KEY
 *   node infra/smoke.mjs https://staging.example.com --replaces https://play.example.com    will phones take these models after those?
 *   node infra/smoke.mjs http://localhost:8787 --register              also creates a test family and deletes it again
 *   node infra/smoke.mjs http://localhost --register --mail http://localhost:8025    also follows the link in the mail
 *
 * Ends with code 1 when something is wrong.
 */
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { parseArgs } from 'node:util';
import { packProblems } from './packs.mjs';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    register: { type: 'boolean' },
    mail: { type: 'string' },
    packs: { type: 'string' },
    replaces: { type: 'string' },
  },
});
const withoutSlash = (address) => address?.replace(/\/+$/, '');
const server = withoutSlash(positionals[0]);
if (!server) {
  console.error(
    'Which server? node infra/smoke.mjs https://play.example.com [--packs KEY] [--replaces ADDRESS] [--register] [--mail ADDRESS]',
  );
  process.exit(2);
}

// ---------------------------------------------------------------- talking to the server (packages/core/src/api.ts)

const sha256 = (data) => createHash('sha256').update(data).digest();
/** A server that takes the call and then says nothing would hold us for five minutes with every question. */
const ask = (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(20_000) });

/** Signs like the app when there is a session. `again` sends an earlier request a second time. */
async function call(method, path, { body, session, proof, again } = {}) {
  const text = body === undefined ? '' : JSON.stringify(body);
  const headers = { ...(text ? { 'content-type': 'application/json' } : {}), ...again };
  if (session && !again) {
    const timestamp = String(Date.now());
    const nonce = randomBytes(16).toString('hex');
    const request = [method, path, timestamp, nonce, text ? sha256(text).toString('hex') : ''].join('\n');
    headers.authorization = `Bearer ${session.token}`;
    headers['x-game-timestamp'] = timestamp;
    headers['x-game-nonce'] = nonce;
    headers['x-game-signature'] = createHmac('sha256', session.secret).update(request).digest('base64url');
    if (proof) headers['x-game-integrity'] = devProof(sha256(request));
  }
  const reply = await ask(server + path, { method, headers, ...(text ? { body: text } : {}) });
  const answer = await reply.json().catch(() => null);
  return { status: reply.status, answer, headers };
}
/** Accepted by test servers, noted but allowed by staging, refused by production. */
const devProof = (hash) =>
  Buffer.from(
    JSON.stringify({
      kind: 'dev',
      mac: createHmac('sha256', 'mirabrilla-development-only').update(hash).digest('base64url'),
    }),
  ).toString('base64url');

function solve({ challenge, difficulty }) {
  for (let i = 0; ; i++) {
    const hash = sha256(`${challenge}:${i}`);
    let bits = 0;
    while (bits < 256 && !(hash[bits >> 3] & (128 >> (bits & 7)))) bits++;
    if (bits >= difficulty) return { challenge, answer: String(i) };
  }
}

// ---------------------------------------------------------------- the checks

let failures = 0;
async function check(title, run) {
  const start = Date.now();
  try {
    const detail = await run();
    console.log(`ok      ${title}${detail ? `: ${detail}` : ''} (${Date.now() - start} ms)`);
  } catch (error) {
    failures++;
    console.log(`FAILED  ${title}: ${error.cause?.message ?? error.message}`);
  }
}
/** A kind is a folder and an ending: creatures/*.glb, creatures/*.mist.webp, props/*.webp ... */
function biggestOfEachKind(files) {
  const kinds = Object.groupBy(files, ({ path }) => path.replace(/[^/.]+(?=\.[^/]*$)/, '*'));
  return Object.values(kinds).map((same) => same.reduce((a, b) => (b.bytes > a.bytes ? b : a)));
}
/** The answer when the status is the expected one. */
function expect({ status, answer }, wanted, code) {
  if (status !== wanted || (code && answer?.error !== code)) {
    throw new Error(
      `expected ${wanted}${code ? ` "${code}"` : ''}, got ${status} ${JSON.stringify(answer)?.slice(0, 200)}`,
    );
  }
  return answer;
}

await check('server and database are well', async () => {
  const health = expect(await call('GET', '/healthz'), 200);
  if (!health.ok || !health.db) throw new Error(JSON.stringify(health));
  return `version ${health.version}, running for ${health.uptimeS} s`;
});
await check('live settings', async () => `version ${expect(await call('GET', '/v1/live'), 200).live.version}`);
// an empty key is a variable that nobody has set: it must fail, not switch the check off
const wantsModels = options.packs !== undefined;
let list;
let models = [];
const made = ({ createdAt }) => `made ${new Date(createdAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`;
await check('list of models and pictures', async () => {
  const signed = expect(await call('GET', '/v1/assets/manifest'), 200);
  const problems = wantsModels ? packProblems(signed, options.packs) : [];
  if (problems.length) throw new Error(problems.join(', '));
  list = JSON.parse(signed.payload);
  models = list.packs.flatMap((p) => p.files);
  const seal = models.length && !signed.signature ? ', NOT SIGNED' : '';
  const age = models.length ? `, ${made(list)}` : '';
  return `version ${list.version}${age}, ${list.packs.length} packs, ${models.length} files${seal}`;
});
if (list && options.replaces !== undefined) {
  await check('phones take these models after those that they know', async () => {
    const reply = await ask(`${withoutSlash(options.replaces)}/v1/assets/manifest`);
    if (!reply.ok) throw new Error(`${options.replaces} does not show its list (${reply.status})`);
    const known = JSON.parse((await reply.json()).payload);
    // the same rule as in apps/mobile/src/services/assets/service.ts
    if (known.version !== list.version && known.createdAt > list.createdAt)
      throw new Error(`no: ${made(list)}, but theirs was ${made(known)}. Build this version again with a new number`);
    // what has not changed keeps its bytes from version to version: tools/last-release.mjs
    const theirs = new Set(known.packs.flatMap(({ files }) => files.map(({ sha256 }) => sha256)));
    const news = models.filter(({ sha256 }) => !theirs.has(sha256));
    const megabytes = (news.reduce((sum, { bytes }) => sum + bytes, 0) / 1e6).toFixed(1);
    return `${news.length} of ${models.length} files are new for them, ${megabytes} MB`;
  });
}
if (models.length) {
  await check('a file arrives as it was made, also for guests', async () => {
    const smallest = models.reduce((a, b) => (b.bytes < a.bytes ? b : a));
    const reply = await ask(`${server}/v1/assets/files/${smallest.sha256}`);
    const content = Buffer.from(await reply.arrayBuffer());
    if (sha256(content).toString('hex') !== smallest.sha256) throw new Error(`${smallest.path}: ${reply.status}`);
    return smallest.path;
  });
}
if (models.length && wantsModels) {
  // One lost file, and no phone finishes this pack. List and files are made in one go, so what gets lost follows a rule: a folder, an
  // ending, everything that is too large. The biggest file of each kind shows that. All thousand would be too many for our own limit
  await check('every pack has its models and pictures', async () => {
    const samples = list.packs.flatMap(({ id, files }) => biggestOfEachKind(files).map((file) => ({ id, ...file })));
    const lost = [];
    const look = async ({ id, path, sha256 }) => {
      const { ok, status } = await ask(`${server}/v1/assets/files/${sha256}`, { method: 'HEAD' });
      if (!ok) lost.push(`${path} of ${id} (${status})`);
    };
    await Promise.all(samples.map(look));
    if (lost.length) throw new Error(`${lost.length} of ${samples.length} files do not arrive, for example ${lost[0]}`);
    return list.packs.map(({ id }) => id).join(', ');
  });
}
await check('nobody gets in without a session', async () => void expect(await call('GET', '/v1/me'), 401));
await check('a position is refused', async () => {
  const body = {
    email: 'smoke@example.com',
    password: 'x'.repeat(12),
    deviceId: randomUUID(),
    lat: 1.23456,
    lng: 6.54321,
  };
  expect(await call('POST', '/v1/auth/login', { body }), 400, 'privacy');
});

if (options.register) {
  const deviceId = randomUUID();
  const email = `smoke-${randomBytes(6).toString('hex')}@example.com`;
  const password = `smoke ${randomBytes(12).toString('hex')}`;
  let session;

  await check('a grown-up registers', async () => {
    const challenge = expect(await call('POST', '/v1/device/challenge', { body: { deviceId } }), 200);
    const avatar = { body: 'tall', skin: 's5', hair: 'curly', hairColor: 'black', aid: 'glasses', color: '#5c8ee6' };
    const person = {
      email,
      password,
      nickname: 'Sunny Otter',
      avatar,
      locale: 'en',
      birthYear: 1985,
      acceptTerms: true,
    };
    session = expect(
      await call('POST', '/v1/auth/register', { body: { ...person, deviceId, work: solve(challenge) } }),
      200,
    );
    return `${challenge.difficulty} bits of work`;
  });
  if (session) {
    let first;
    await check('a signed request works', async () => {
      first = await call('GET', '/v1/me', { session });
      return expect(first, 200).me.nickname;
    });
    await check(
      'the same request again is refused',
      async () => void expect(await call('GET', '/v1/me', { again: first.headers }), 401, 'replay'),
    );
    await check('the game state arrives', async () => {
      const { rev } = expect(await call('GET', '/v1/player', { session }), 200);
      const synced = expect(await call('POST', '/v1/player/sync', { session, body: { rev, commands: [] } }), 200);
      return `revision ${synced.rev}`;
    });
    if (options.mail) {
      await check('the mail arrives and its link works', async () => {
        const token = await tokenFromMail(email);
        expect(await call('POST', '/v1/auth/verify-email', { body: { token } }), 200);
        const me = expect(await call('GET', '/v1/me', { session }), 200);
        if (!me.emailVerified) throw new Error('the address is still not confirmed');
      });
    }
    await check('the family is deleted again', async () => {
      const { deleteAfter } = expect(
        await call('DELETE', '/v1/account', { session, proof: true, body: { password } }),
        200,
      );
      return `final on ${new Date(deleteAfter).toISOString().slice(0, 10)}`;
    });
  }
}

/** Reads the link from the mail catcher (https://mailpit.axllent.org/docs/api-v1/). */
async function tokenFromMail(to) {
  const catcher = options.mail.replace(/\/+$/, '');
  for (let i = 0; i < 40; i++) {
    const found = await (await ask(`${catcher}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    if (found.messages?.length) {
      const mail = await (await ask(`${catcher}/api/v1/message/${found.messages[0].ID}`)).json();
      const token = /[?&#/](?:token=)?([A-Za-z0-9_-]{40,})/.exec(mail.Text)?.[1];
      if (!token) throw new Error(`no link in the mail "${mail.Subject}"`);
      return token;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('no mail within 20 seconds');
}

console.log(failures ? `\n${failures} checks failed` : '\nAll well');
process.exit(failures ? 1 : 0);
