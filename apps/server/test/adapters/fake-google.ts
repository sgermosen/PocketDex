/** Google's servers, as far as the adapters need them: exchange of signed statements for access tokens, and answers. */
import type { KeyPairKeyObjectResult } from 'node:crypto';
import { generateKeyPairSync, sign, verify } from 'node:crypto';
import type { Fetch, ServiceAccount } from '../../src/integrity/google-api.ts';

const newPair = (): KeyPairKeyObjectResult => generateKeyPairSync('rsa', { modulusLength: 2048 });
const pair = newPair();
export const serviceAccount: ServiceAccount = {
  clientEmail: 'server@mirabrilla-test.iam.gserviceaccount.com',
  privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  tokenUri: 'https://oauth2.googleapis.com/token',
};

/** As entered in the push subscription. */
export const PUSH = {
  audience: 'https://play.example/v1/store/google/notifications',
  serviceAccount: 'push@mirabrilla-test.iam.gserviceaccount.com',
};

type Answer = Response | Promise<Response>;
export interface Call {
  method: string;
  url: string;
  body: unknown;
}

export class FakeGoogle {
  now = Date.UTC(2026, 11, 24, 12);
  /** Statements that were exchanged for a token. */
  readonly statements: Array<Record<string, unknown>> = [];
  readonly calls: Call[] = [];
  answer: (call: Call) => Answer = () => Response.json({ error: { message: 'not found' } }, { status: 404 });
  /** Tokens that Google no longer accepts. */
  readonly withdrawn = new Set<string>();
  tokenAnswer: (() => Answer) | undefined;
  /** Keys that sign the push messages, by id, as Google publishes them. */
  readonly pushKeys = new Map([['key-1', newPair()]]);
  keysAnswer: (() => Answer) | undefined;
  /** How often the published keys were loaded. */
  keysLoaded = 0;

  readonly fetch: Fetch = async (url, init = {}) => {
    if (url === 'https://www.googleapis.com/oauth2/v3/certs') return this.publishedKeys();
    if (url === serviceAccount.tokenUri) return this.tokenAnswer?.() ?? this.exchange(String(init.body));
    const token = new Headers(init.headers).get('authorization') ?? '';
    if (!/^Bearer token-\d+$/.test(token) || this.withdrawn.has(token.slice(7))) {
      return Response.json({ error: { message: 'Invalid Credentials' } }, { status: 401 });
    }
    const call = { method: init.method ?? 'GET', url, body: init.body ? JSON.parse(String(init.body)) : undefined };
    this.calls.push(call);
    return this.answer(call);
  };

  private publishedKeys(): Answer {
    this.keysLoaded++;
    if (this.keysAnswer) return this.keysAnswer();
    const keys = [...this.pushKeys].map(([kid, { publicKey }]) => ({
      ...publicKey.export({ format: 'jwk' }),
      kid,
      alg: 'RS256',
      use: 'sig',
    }));
    return Response.json({ keys }, { headers: { 'cache-control': 'public, max-age=20000, must-revalidate' } });
  }

  /** Authorization header of a push message. */
  pushToken(claims: object = {}, options: { kid?: string; alg?: string; by?: string } = {}): string {
    const { kid = 'key-1', alg = 'RS256', by = kid } = options;
    const seconds = Math.floor(this.now / 1000);
    const usual = {
      iss: 'https://accounts.google.com',
      aud: PUSH.audience,
      email: PUSH.serviceAccount,
      email_verified: true,
      iat: seconds,
      exp: seconds + 3600,
    };
    const part = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');
    const text = `${part({ alg, kid, typ: 'JWT' })}.${part({ ...usual, ...claims })}`;
    const key = (this.pushKeys.get(by) ?? newPair()).privateKey;
    return `Bearer ${text}.${sign('sha256', Buffer.from(text), key).toString('base64url')}`;
  }

  private exchange(form: string): Response {
    const fields = new URLSearchParams(form);
    const [header = '', claims = '', signature = ''] = (fields.get('assertion') ?? '').split('.');
    const text = Buffer.from(`${header}.${claims}`);
    const isSigned = verify('sha256', text, pair.publicKey, Buffer.from(signature, 'base64url'));
    const read = (part: string): Record<string, unknown> => JSON.parse(Buffer.from(part, 'base64url').toString());
    if (
      !isSigned ||
      read(header).alg !== 'RS256' ||
      fields.get('grant_type') !== 'urn:ietf:params:oauth:grant-type:jwt-bearer'
    ) {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    this.statements.push(read(claims));
    return Response.json({ access_token: `token-${this.statements.length}`, expires_in: 3600, token_type: 'Bearer' });
  }
}
