/** Phones: challenges, attestation, work for phones that cannot prove anything, and proofs of single requests. */
import type {
  AttestDeviceRequest,
  AttestDeviceResponse,
  ChallengeResponse,
  DevicePlatform,
  DeviceTrust,
  WorkAnswer,
} from '@game/core';
import { z } from 'zod';
import type { IntegrityVerifier, KnownDevice } from '../adapters.ts';
import type { Queryable } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import type { Limiter } from '../http/limits.ts';
import { utcDay } from '../lib/clock.ts';
import { randomToken, sha256, tokenHash } from '../lib/crypto.ts';
import type { Base } from './base.ts';
import { signal } from './signals.ts';

export interface Device extends KnownDevice {
  id: string;
  trust: DeviceTrust;
}
/** A row of `challenges`. Only the hash is kept, so nobody can read a challenge out of the database. */
interface OpenChallenge {
  hash: string;
  device_id: string;
  difficulty: number;
  expires_at: number;
}

const CHALLENGE_MS = 10 * 60_000;
/** The more challenges a network asks for, the more each of them costs: one more bit is twice the work. */
const EXTRA_WORK: ReadonlyArray<[challenges: number, bits: number]> = [
  [300, 6],
  [100, 4],
  [30, 2],
];

export const proofSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('appattest'), keyId: z.string().max(200), assertion: z.string().max(10_000) }),
  z.strictObject({ kind: z.literal('playintegrity'), token: z.string().max(20_000) }),
  z.strictObject({ kind: z.literal('dev'), mac: z.string().max(100) }),
]);

export function zeroBits(hash: Buffer): number {
  let bits = 0;
  for (const byte of hash) {
    if (byte !== 0) return bits + Math.clz32(byte) - 24;
    bits += 8;
  }
  return bits;
}

export class Devices {
  private readonly base: Base;
  private readonly verifier: IntegrityVerifier;
  private readonly limiter: Limiter;

  constructor(base: Base, verifier: IntegrityVerifier, limiter: Limiter) {
    this.base = base;
    this.verifier = verifier;
    this.limiter = limiter;
  }

  async challenge(deviceId: string, network: string): Promise<ChallengeResponse> {
    const { config, clock } = this.base;
    const verified = await this.isVerified(deviceId);
    const asked = this.limiter.count(`challenge:${network}`);
    this.limiter.take(`challenge:${network}`, { max: 2_000, windowS: 600 });
    const extra = EXTRA_WORK.find(([n]) => asked >= n * config.limitScale)?.[1] ?? 0;
    const difficulty = verified ? 0 : config.workBits + extra;
    const challenge = randomToken();
    const expiresAt = clock.now() + CHALLENGE_MS;
    await this.keepChallenge({ hash: tokenHash(challenge), device_id: deviceId, difficulty, expires_at: expiresAt });
    return { challenge, difficulty, expiresAt };
  }

  private async keepChallenge(c: OpenChallenge): Promise<void> {
    await this.base.db.query(
      'INSERT INTO challenges (hash, device_id, difficulty, expires_at) VALUES ($1, $2, $3, $4)',
      [c.hash, c.device_id, c.difficulty, c.expires_at],
    );
  }

  /** Every challenge works once, for the device that asked for it. */
  private async takeChallenge(challenge: string, deviceId: string): Promise<OpenChallenge> {
    const [row] = await this.base.db.query<OpenChallenge>(
      'DELETE FROM challenges WHERE hash = $1 AND device_id = $2 AND expires_at > $3 RETURNING hash, device_id, difficulty, expires_at',
      [tokenHash(challenge), deviceId, this.base.clock.now()],
    );
    if (!row) throw refuse('challenge');
    return row;
  }

  async attest(request: AttestDeviceRequest & { deviceId: string }): Promise<AttestDeviceResponse> {
    // taken before Apple or Google are asked: two requests at the same moment must not both get an answer for it
    const challenge = await this.takeChallenge(request.challenge, request.deviceId);
    let answer: Awaited<ReturnType<IntegrityVerifier['register']>>;
    try {
      answer = await this.verifier.register(request);
    } catch (error) {
      this.base.log.error({ err: error }, 'integrity service is not reachable');
      // nobody has said a word about this phone, so it may ask again with the same challenge, until its old end
      await this.keepChallenge(challenge);
      throw refuse('busy', undefined, { retryAfter: 5 });
    }
    const { trust, key } = answer;
    const now = this.base.clock.now();
    // trust only grows: a failed attempt must not switch off the phone of somebody else
    const [row] = await this.base.db.query<{ trust: DeviceTrust }>(
      `INSERT INTO devices AS d (id, platform, trust, key_id, public_key, counter, attested_at, created_at, last_day)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET
         platform = CASE WHEN EXCLUDED.trust = 'verified' OR d.trust = 'basic' THEN EXCLUDED.platform ELSE d.platform END,
         key_id = CASE WHEN EXCLUDED.trust = 'verified' THEN EXCLUDED.key_id ELSE d.key_id END,
         public_key = CASE WHEN EXCLUDED.trust = 'verified' THEN EXCLUDED.public_key ELSE d.public_key END,
         counter = CASE WHEN EXCLUDED.trust = 'verified' THEN EXCLUDED.counter ELSE d.counter END,
         attested_at = COALESCE(EXCLUDED.attested_at, d.attested_at),
         trust = CASE WHEN EXCLUDED.trust = 'verified' THEN 'verified' ELSE d.trust END
       RETURNING trust`,
      [
        request.deviceId,
        request.platform,
        trust,
        key?.keyId ?? null,
        key?.publicKey ?? null,
        key?.counter ?? null,
        trust === 'verified' ? now : null,
        now,
        utcDay(now),
      ],
    );
    return { trust: row!.trust };
  }

  /** Phones that are not verified pay for a new session with a little work, which makes trying thousands expensive. */
  async checkWork(deviceId: string, work: WorkAnswer | undefined): Promise<void> {
    if (await this.isVerified(deviceId)) return;
    if (!work) throw refuse('work');
    const { difficulty } = await this.takeChallenge(work.challenge, deviceId);
    if (zeroBits(sha256(`${work.challenge}:${work.answer}`)) < difficulty) throw refuse('work');
  }

  private async isVerified(deviceId: string): Promise<boolean> {
    const [row] = await this.base.db.query<{ trust: DeviceTrust }>('SELECT trust FROM devices WHERE id = $1', [
      deviceId,
    ]);
    return row?.trust === 'verified';
  }

  /** Makes sure that there is a row for a device that starts a session. */
  async remember(t: Queryable, deviceId: string, platform: DevicePlatform): Promise<void> {
    const now = this.base.clock.now();
    await t.query(
      `INSERT INTO devices (id, platform, trust, created_at, last_day) VALUES ($1, $2, 'basic', $3, $4)
       ON CONFLICT (id) DO UPDATE SET last_day = EXCLUDED.last_day`,
      [deviceId, platform, now, utcDay(now)],
    );
  }

  /**
   * Is this exact request from our own app on a genuine device? INTEGRITY_MODE decides what a no means:
   * dev and enforce refuse the request, monitor only writes it down.
   */
  async checkProof(player: { playerId: string; device: Device }, header: unknown, requestHash: Buffer): Promise<void> {
    const reason = await this.verifyProof(player.device, header, requestHash);
    if (!reason) return;
    const { config, db, clock, log } = this.base;
    log.warn({ mode: config.integrity.mode, platform: player.device.platform, reason }, 'integrity proof refused');
    await db.query('UPDATE devices SET failures = failures + 1 WHERE id = $1', [player.device.id]);
    await signal(db, player.playerId, 'integrity', reason, clock.now());
    if (config.integrity.mode !== 'monitor') throw refuse('integrity');
  }

  /** Returns null when everything is fine, otherwise the reason. */
  private async verifyProof(device: Device, header: unknown, requestHash: Buffer): Promise<string | null> {
    if (typeof header !== 'string' || !header) return 'no proof';
    let proof: z.infer<typeof proofSchema>;
    try {
      proof = proofSchema.parse(JSON.parse(Buffer.from(header, 'base64url').toString('utf8')));
    } catch {
      return 'proof cannot be read';
    }
    let answer: Awaited<ReturnType<IntegrityVerifier['check']>>;
    try {
      answer = await this.verifier.check(proof, requestHash, device);
    } catch (error) {
      this.base.log.error({ err: error }, 'integrity service is not reachable');
      if (this.base.config.integrity.mode === 'monitor') return 'integrity service is not reachable';
      throw refuse('busy', undefined, { retryAfter: 5 });
    }
    if (!answer.ok) return answer.reason ?? 'not accepted';
    if (answer.counter === undefined) return null;
    // the counter of the device's key must grow, otherwise this proof is a copy
    const { count } = await this.base.db.query(
      'UPDATE devices SET counter = $2 WHERE id = $1 AND (counter IS NULL OR counter < $2)',
      [device.id, answer.counter],
    );
    return count === 1 ? null : 'proof was used before';
  }
}
