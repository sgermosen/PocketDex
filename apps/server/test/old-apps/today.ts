/**
 * What the app of today says to the server, with an example of everything. `npm run old-apps -- --freeze` writes it down
 * for a version that people get. From then on old-apps.test.ts asks whether the server still understands that version.
 * A new field of a body or a command gets an example here. Names, passwords and keys are made up and open nothing.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ClientMessage, Command, IntegrityProof, RouteBody, RouteId, RouteQuery } from '@game/core';
import { DEFAULT_AVATAR, defaultSafety, EMOTES, HEADERS, isSystemCommand } from '@game/core';
import { examples } from '../../../../packages/core/test/support/examples.ts';
import { Play } from '../../../../packages/core/test/support/play.ts';
import { signRequest } from '../../../mobile/src/services/net/signing.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';

/** Kept as a file next to this one, as `<app>.json`. */
export interface OldApp {
  /** Its version. */
  app: string;
  /** The day on which it was written down. */
  frozen: string;
  /** Everything that it calls. */
  routes: string[];
  bodies: Record<string, unknown[]>;
  queries: Record<string, unknown[]>;
  /** In the letters of `POST /v1/player/sync`. */
  commands: unknown[];
  /** On the open line. */
  messages: unknown[];
  proofs: unknown[];
  signed: { method: string; path: string; body: string; headers: Record<string, string>; secret: string };
}

type Having<What extends 'body' | 'query'> = {
  [R in RouteId]: [What extends 'body' ? RouteBody<R> : RouteQuery<R>] extends [undefined] ? never : R;
}[RouteId];

const deviceId = '0f0e0d0c-0b0a-4908-8706-050403020100';
const somebody = '7d0f2b1c-5a1e-4c58-9a35-0d7b1f6c2e11';
const secret = 'made-up-and-opens-nothing-at-all-0001';
const password = 'made up and opens nothing';
const email = 'somebody@example.com';
const work = { challenge: secret, answer: '4711' };
const move = { lane: 0, timing: 0.9 };

/** With everything that the app can say, and where something may be missing, also without it. */
const BODIES: { [R in Having<'body'>]?: Array<RouteBody<R>> } = {
  'POST /v1/device/challenge': [{ deviceId }],
  'POST /v1/device/attest': [
    { deviceId, platform: 'ios', challenge: secret, keyId: secret, attestation: secret },
    { deviceId, platform: 'android', challenge: secret, token: secret },
  ],
  'POST /v1/auth/register': [
    {
      deviceId,
      email,
      password,
      nickname: 'Brave Lantern',
      avatar: DEFAULT_AVATAR,
      locale: 'es-MX',
      birthYear: 1985,
      acceptTerms: true,
      work,
      familyCode: 'KPTR-4WXY',
    },
    {
      deviceId,
      email,
      password,
      nickname: 'Brave Lantern',
      avatar: DEFAULT_AVATAR,
      locale: 'en',
      birthYear: 1985,
      acceptTerms: true,
    },
  ],
  'POST /v1/auth/login': [
    { deviceId, email, password, work },
    { deviceId, email, password },
  ],
  'POST /v1/auth/pair': [{ deviceId, code: 'KPTR-4WXY' }],
  'POST /v1/auth/forgot': [{ email }],
  'POST /v1/auth/reset': [{ token: secret, password }],
  'POST /v1/auth/verify-email': [{ token: secret }],
  'PATCH /v1/family': [{ name: 'The Lanterns' }],
  'POST /v1/family/kids': [
    { nickname: 'Quiet Pebble', ageBand: 'little', avatar: DEFAULT_AVATAR, consentVersion: CONSENT_VERSIONS[0] },
  ],
  'PATCH /v1/family/players/:id': [
    { nickname: 'Quiet Pebble', ageBand: 'kid', avatar: DEFAULT_AVATAR },
    { ageBand: 'tween' },
  ],
  'DELETE /v1/family/players/:id': [{ password }],
  'POST /v1/family/invite': [{ password }],
  'PUT /v1/family/players/:id/safety': [defaultSafety('little'), { radiusM: 400 }],
  'DELETE /v1/account': [{ password }],
  'POST /v1/player/sync': [
    {
      rev: 12,
      commands: [
        { id: 'example-0001', at: 1_801_000_000_000, tz: -360, cmd: { type: 'outing.end' } },
        {
          id: 'example-0002',
          at: 1_801_000_060_000,
          tz: -360,
          cmd: { type: 'purify.leave' },
          shownAt: 1_801_600_000_000,
        },
      ],
    },
    { rev: 0, commands: [] },
  ],
  'POST /v1/player/import': [{ state: new Play().state }],
  'POST /v1/friends': [{ code: 'KPTR-4WXY' }],
  'POST /v1/gifts': [
    { to: somebody, emote: EMOTES[0], item: 'apple' },
    { to: somebody, emote: EMOTES[0] },
  ],
  'POST /v1/approvals/:id': [{ approve: true }],
  'POST /v1/trades': [
    { to: somebody, giveUid: 'c12', wants: 'comet' },
    { to: somebody, giveUid: 'c12' },
  ],
  'POST /v1/trades/:id/answer': [{ giveUid: 'c12' }],
  'POST /v1/trades/:id/confirm': [{ getUid: 'c12' }],
  'POST /v1/shop/orders': [
    { offerId: 'rides', forPlayerId: somebody, provider: 'apple', again: true },
    { offerId: 'rides', forPlayerId: somebody, provider: 'google' },
  ],
  'POST /v1/shop/orders/:id/confirm': [
    { receipt: { provider: 'apple', jws: secret } },
    { receipt: { provider: 'google', productId: 'rides', purchaseToken: secret } },
    { receipt: { provider: 'sandbox', decision: 'approve' } },
  ],
};

const QUERIES: { [R in Having<'query'>]?: Array<RouteQuery<R>> } = {
  'GET /v1/family/report': [{ days: '7' }, {}],
  'GET /v1/friends': [{ player: somebody }, {}],
  'DELETE /v1/friends/:id': [{ player: somebody }, {}],
};

/** What the examples of the rules do without. */
const MORE_COMMANDS: Command[] = [
  { type: 'profile.update', patch: { avatar: DEFAULT_AVATAR } },
  { type: 'safety.update', patch: defaultSafety('kid') },
  {
    type: 'match.finish',
    stage: 'm-match',
    seed: 7,
    hearts: [3, 2, 1],
    actions: [
      { ...move, do: 'cheer' },
      { ...move, do: 'special' },
      { lane: 0, do: 'swap', to: 1 },
      { lane: 0, do: 'snack' },
      { ...move, do: 'guard' },
    ],
  },
];

const MESSAGES: ClientMessage[] = [
  { t: 'auth', token: secret, timestamp: '1801000000000', nonce: 'a'.repeat(32), signature: secret },
  { t: 'ping' },
  { t: 'party.create' },
  { t: 'party.join', code: 'KPTR' },
  { t: 'party.leave' },
  ...EMOTES.map((id) => ({ t: 'emote', id }) as const),
  { t: 'coop.open', stage: 'm-match' },
  { t: 'coop.ready', uids: ['c12', 'c13'] },
  { t: 'coop.begin' },
  { t: 'coop.act', action: { ...move, do: 'cheer' } },
  { t: 'coop.act', action: { ...move, do: 'special' } },
  { t: 'coop.act', action: { lane: 0, do: 'swap', to: 1 } },
  { t: 'coop.act', action: { lane: 0, do: 'snack' } },
  { t: 'coop.act', action: { ...move, do: 'guard' } },
];

const PROOFS: IntegrityProof[] = [
  { kind: 'appattest', keyId: secret, assertion: secret },
  { kind: 'playintegrity', token: secret },
  { kind: 'dev', mac: secret },
];

/** The moment that this request shows as its own. */
export const SIGNED_AT = Date.UTC(2027, 0, 15, 12);

function signed(app: string): OldApp['signed'] {
  const request = { method: 'POST', path: `/v1/friends/${somebody}/accept?a=b`, body: '{"example":"añ"}' };
  const { headers } = signRequest({ token: secret, secret }, { ...request, now: SIGNED_AT, nonce: 'a'.repeat(32) });
  return { ...request, headers: { ...headers, [HEADERS.client]: `ios/${app}` }, secret };
}

const SOURCES = fileURLToPath(new URL('../../../mobile/src/', import.meta.url));

/** Every route whose name stands somewhere in the app. */
function calledByTheApp(): string[] {
  const sources = readdirSync(SOURCES, { recursive: true, encoding: 'utf8' }).filter((file) => /\.tsx?$/.test(file));
  const names = sources.flatMap((file) =>
    [...readFileSync(SOURCES + file, 'utf8').matchAll(/'((?:GET|POST|PUT|PATCH|DELETE) \/v1\/[^']*)'/g)].map(
      ([, id]) => id!,
    ),
  );
  return [...new Set(names)].sort();
}

/** The same text that a file keeps, so that both can be compared. */
const asInAFile = (app: OldApp): OldApp => JSON.parse(JSON.stringify(app)) as OldApp;

export const appOfToday = (version: string, now: number): OldApp =>
  asInAFile({
    app: version,
    frozen: new Date(now).toISOString().slice(0, 10),
    routes: calledByTheApp(),
    bodies: BODIES,
    queries: QUERIES,
    commands: [
      ...examples()
        .map(([, cmd]) => cmd)
        .filter((cmd) => !isSystemCommand(cmd)),
      ...MORE_COMMANDS,
    ],
    messages: MESSAGES,
    proofs: PROOFS,
    signed: signed(version),
  });
