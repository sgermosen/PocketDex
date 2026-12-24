/**
 * Play Integrity, standard requests: Google says whether a request comes from our own app, installed by Google Play, on
 * a genuine Android device. The token is bound to one request by its hash.
 * https://developer.android.com/google/play/integrity/verdicts
 */
import type { Fetch, GoogleApi, ServiceAccount } from './google-api.ts';
import { createGoogleApi } from './google-api.ts';

export interface PlayIntegrityOptions {
  packageName: string;
  /** SHA-256 of the app signing certificates: hex (with or without colons) or base64. */
  certificates: string[];
  serviceAccount: ServiceAccount;
  /** Lowest level that counts as genuine. */
  device?: 'MEETS_BASIC_INTEGRITY' | 'MEETS_DEVICE_INTEGRITY' | 'MEETS_STRONG_INTEGRITY';
  /** false also accepts accounts that did not get the app from Google Play. */
  requireLicence?: boolean;
  /** Oldest accepted token. Tokens are made for one request, so they are seconds old. */
  maxAgeMs?: number;
  /** true accepts the canned answers that testers can set up in the Play Console. */
  allowTestAnswers?: boolean;
  fetch?: Fetch;
  now?: () => number;
}

export type Verdict = { ok: true } | { ok: false; reason: string };

export interface PlayIntegrity {
  /** requestHash: the texts that the app may have used. Usually one. */
  check(token: string, requestHash: readonly string[]): Promise<Verdict>;
}

/** The parts of TokenPayloadExternal that matter here. */
interface TokenPayload {
  requestDetails?: { requestPackageName?: string; timestampMillis?: string; requestHash?: string };
  appIntegrity?: { appRecognitionVerdict?: string; packageName?: string; certificateSha256Digest?: string[] };
  deviceIntegrity?: { deviceRecognitionVerdict?: string[] };
  accountDetails?: { appLicensingVerdict?: string };
  testingDetails?: { isTestingResponse?: boolean };
}

const SCOPE = 'https://www.googleapis.com/auth/playintegrity';
/** A phone's clock is not involved, but Google's and ours may differ a little. */
const CLOCK_SKEW_MS = 60_000;

/** Certificate fingerprints come as hex from the Play Console and as web-safe base64 from the API. */
export function fingerprint(text: string): string {
  const hex = text.replaceAll(':', '').toLowerCase();
  return /^[0-9a-f]{64}$/.test(hex) ? hex : Buffer.from(text, 'base64').toString('hex');
}

export function createPlayIntegrity(options: PlayIntegrityOptions): PlayIntegrity {
  const now = options.now ?? Date.now;
  const maxAgeMs = options.maxAgeMs ?? 5 * 60_000;
  const level = options.device ?? 'MEETS_DEVICE_INTEGRITY';
  const certificates = new Set(options.certificates.map(fingerprint));
  const api: GoogleApi = createGoogleApi({
    account: options.serviceAccount,
    scope: SCOPE,
    ...(options.fetch ? { fetch: options.fetch } : {}),
    now,
  });
  const url = `https://playintegrity.googleapis.com/v1/${encodeURIComponent(options.packageName)}:decodeIntegrityToken`;

  /** The first thing that is wrong, or undefined. */
  function problem(payload: TokenPayload, requestHash: readonly string[]): string | undefined {
    const { requestDetails: request, appIntegrity: app } = payload;
    if (!request) return 'token has no request details';
    if (request.requestPackageName !== options.packageName) return 'token was made for another app';
    if (!request.requestHash || !requestHash.includes(request.requestHash)) return 'token was made for another request';
    const age = now() - Number(request.timestampMillis);
    if (!(age <= maxAgeMs && age >= -CLOCK_SKEW_MS)) return 'token is too old';
    if (payload.testingDetails?.isTestingResponse && !options.allowTestAnswers) return 'token holds a test answer';

    if (app?.appRecognitionVerdict !== 'PLAY_RECOGNIZED') return `app is ${app?.appRecognitionVerdict ?? 'unknown'}`;
    if (app.packageName !== options.packageName) return 'app has another package name';
    const signers = (app.certificateSha256Digest ?? []).map(fingerprint);
    if (!signers.length || !signers.every((s) => certificates.has(s))) return 'app is signed with another certificate';

    const device = payload.deviceIntegrity?.deviceRecognitionVerdict ?? [];
    if (!device.includes(level)) return `device does not reach ${level}`;
    const licence = payload.accountDetails?.appLicensingVerdict;
    if (options.requireLicence !== false && licence !== 'LICENSED') return `licence is ${licence ?? 'unknown'}`;
    return undefined;
  }

  return {
    async check(token, requestHash) {
      const { status, body } = await api.call('POST', url, { integrityToken: token });
      if (status !== 200) return { ok: false, reason: `Google cannot read the token (${status})` };
      const payload = (body as { tokenPayloadExternal?: TokenPayload }).tokenPayloadExternal;
      const reason = payload ? problem(payload, requestHash) : 'Google sent no verdict';
      return reason ? { ok: false, reason } : { ok: true };
    },
  };
}
