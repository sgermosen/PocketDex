/** Google's servers, as far as the adapters need them: exchange of signed statements for access tokens, and answers. */
import { generateKeyPairSync, verify } from 'node:crypto';
import type { Fetch, ServiceAccount } from '../../src/integrity/google-api.ts';

const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const serviceAccount: ServiceAccount = {
  clientEmail: 'server@mirabrilla-test.iam.gserviceaccount.com',
  privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
  tokenUri: 'https://oauth2.googleapis.com/token',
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

  readonly fetch: Fetch = async (url, init = {}) => {
    if (url === serviceAccount.tokenUri) return this.tokenAnswer?.() ?? this.exchange(String(init.body));
    const token = new Headers(init.headers).get('authorization') ?? '';
    if (!/^Bearer token-\d+$/.test(token) || this.withdrawn.has(token.slice(7))) {
      return Response.json({ error: { message: 'Invalid Credentials' } }, { status: 401 });
    }
    const call = { method: init.method ?? 'GET', url, body: init.body ? JSON.parse(String(init.body)) : undefined };
    this.calls.push(call);
    return this.answer(call);
  };

  private exchange(form: string): Response {
    const fields = new URLSearchParams(form);
    const [header = '', claims = '', signature = ''] = (fields.get('assertion') ?? '').split('.');
    const text = Buffer.from(`${header}.${claims}`);
    const isSigned = verify('sha256', text, pair.publicKey, Buffer.from(signature, 'base64url'));
    const read = (part: string): Record<string, unknown> => JSON.parse(Buffer.from(part, 'base64url').toString());
    if (!isSigned || read(header)['alg'] !== 'RS256' || fields.get('grant_type') !== 'urn:ietf:params:oauth:grant-type:jwt-bearer') {
      return Response.json({ error: 'invalid_grant' }, { status: 400 });
    }
    this.statements.push(read(claims));
    return Response.json({ access_token: `token-${this.statements.length}`, expires_in: 3600, token_type: 'Bearer' });
  }
}
