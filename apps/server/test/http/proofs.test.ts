import type { IntegrityProof } from '@game/core';
import { PROOF_ROUTES } from '@game/core';
import { afterEach, describe, expect, it } from 'vitest';
import type { IntegrityVerifier } from '../../src/adapters.ts';
import type { Phone } from '../support/phone.ts';
import { devProof } from '../support/phone.ts';
import type { World, WorldOptions } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World | undefined;
const start = async (options: WorldOptions): Promise<World> => (world = await startWorld(options));
afterEach(async () => {
  await world?.close();
  world = undefined;
});

/** A route with a proof that changes nothing as long as the password is wrong. */
const leave = (phone: Phone, proof?: string | null) =>
  phone.call('DELETE /v1/account', { body: { password: 'wrong password' }, ...(proof === undefined ? {} : { proof }) });
const signals = (w: World, id: string) =>
  w.db.query<{ rule: string; detail: string }>('SELECT rule, detail FROM signals WHERE player_id = $1', [id]);
const wrap = (proof: IntegrityProof | object): string => Buffer.from(JSON.stringify(proof)).toString('base64url');

describe('INTEGRITY_MODE=dev', () => {
  it('needs the development proof for exactly this request', async () => {
    const w = await start({ env: { INTEGRITY_MODE: 'dev' } });
    const phone = await w.parent();
    expect(await leave(phone)).toMatchObject({ status: 401, error: 'credentials' });
    for (const proof of [
      null,
      'nonsense',
      wrap({ kind: 'dev' }),
      wrap({ kind: 'dev', mac: 'x', more: 1 }),
      devProof(Buffer.alloc(32)),
    ]) {
      expect(await leave(phone, proof)).toMatchObject({ status: 403, error: 'integrity' });
    }
    expect(await signals(w, phone.id)).toMatchObject([{ rule: 'integrity' }]);
  });

  it('asks for it on every route of the contract that needs one, before anything else happens', async () => {
    const w = await start({});
    const parent = await w.parent();
    const own = PROOF_ROUTES.filter((r) => w.app.hasRoute({ method: r.split(' ')[0] as 'GET', url: r.split(' ')[1]! }));
    expect(own).toEqual(
      expect.arrayContaining([
        'POST /v1/player/import',
        'POST /v1/shop/orders',
        'POST /v1/shop/orders/:id/confirm',
        'DELETE /v1/account',
        'DELETE /v1/family/players/:id',
      ]),
    );
    const bodies: Partial<Record<(typeof own)[number], unknown>> = {
      'POST /v1/player/import': { state: { schema: 1, guest: true, id: 'x' } },
      'POST /v1/shop/orders': { offerId: 'x', forPlayerId: parent.id, provider: 'google' },
      'POST /v1/shop/orders/:id/confirm': { receipt: { provider: 'sandbox', decision: 'approve' } },
      'DELETE /v1/account': { password: parent.password },
      'DELETE /v1/family/players/:id': { password: parent.password },
    };
    for (const route of own) {
      const [method, path] = route.split(' ') as [string, string];
      if (!(route in bodies)) continue;
      const answer = await parent.send(method, path.replace(':id', parent.id), bodies[route], { proof: null });
      expect(answer, route).toMatchObject({ status: 403, error: 'integrity' });
    }
  });
});

describe('INTEGRITY_MODE=monitor', () => {
  it('lets everybody in and writes down who had no proof', async () => {
    const w = await start({ env: { INTEGRITY_MODE: 'monitor' } });
    const phone = await w.parent();
    expect(await leave(phone, null)).toMatchObject({ status: 401, error: 'credentials' });
    // development proofs count for nothing here
    expect(await leave(phone)).toMatchObject({ status: 401, error: 'credentials' });
    expect(await signals(w, phone.id)).toHaveLength(1);
    const [device] = await w.db.query<{ failures: number }>('SELECT failures FROM devices WHERE id = $1', [
      phone.deviceId,
    ]);
    expect(device!.failures).toBe(2);
  });
});

describe('INTEGRITY_MODE=enforce', () => {
  /** Like App Attest: a key per phone and a counter that grows with every proof. */
  const attest: IntegrityVerifier = {
    register: async ({ platform }) =>
      platform === 'ios'
        ? { trust: 'verified', key: { keyId: 'k1', publicKey: 'cHVibGlj', counter: 0 } }
        : { trust: 'basic' },
    async check(proof, _, device) {
      if (proof.kind !== 'appattest' || proof.keyId !== device.keyId) return { ok: false, reason: 'unknown key' };
      return { ok: true, counter: Number(proof.assertion) };
    },
  };

  it('refuses development proofs and phones that never introduced themselves', async () => {
    const w = await start({ env: { INTEGRITY_MODE: 'enforce' }, adapters: { integrity: attest } });
    const phone = await w.parent();
    expect(await leave(phone)).toMatchObject({ status: 403, error: 'integrity' });
    expect(await leave(phone, wrap({ kind: 'appattest', keyId: 'k1', assertion: '1' }))).toMatchObject({
      status: 403,
      error: 'integrity',
    });
  });

  it('accepts every proof of a genuine phone once', async () => {
    const w = await start({ env: { INTEGRITY_MODE: 'enforce' }, adapters: { integrity: attest } });
    const phone = w.phone('ios');
    const { challenge } = await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } });
    await phone.ok('POST /v1/device/attest', {
      body: { deviceId: phone.deviceId, platform: 'ios', challenge, keyId: 'k1', attestation: 'x' },
    });
    await w.parent({}, phone);
    expect((await phone.ok('GET /v1/sessions'))[0]).toMatchObject({ platform: 'ios', trust: 'verified' });
    const proof = (counter: number) => wrap({ kind: 'appattest', keyId: 'k1', assertion: String(counter) });
    expect(await leave(phone, proof(1))).toMatchObject({ error: 'credentials' });
    expect(await leave(phone, proof(1))).toMatchObject({ error: 'integrity' });
    const together = await Promise.all([leave(phone, proof(5)), leave(phone, proof(5)), leave(phone, proof(5))]);
    expect(together.map((a) => a.error).sort()).toEqual(['credentials', 'integrity', 'integrity']);
  });

  it('does not take the proof away from a verified phone when a stranger registers with its number', async () => {
    const w = await start({ env: { INTEGRITY_MODE: 'enforce' }, adapters: { integrity: attest } });
    const phone = w.phone('ios');
    const introduce = async (platform: 'ios' | 'android') => {
      const { challenge } = await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } });
      return phone.ok('POST /v1/device/attest', {
        body: { deviceId: phone.deviceId, platform, challenge, keyId: 'k1', attestation: 'x' },
      });
    };
    expect(await introduce('ios')).toEqual({ trust: 'verified' });
    expect(await introduce('android')).toEqual({ trust: 'verified' });
    const [device] = await w.db.query('SELECT platform, key_id, trust FROM devices WHERE id = $1', [phone.deviceId]);
    expect(device).toEqual({ platform: 'ios', key_id: 'k1', trust: 'verified' });
  });

  it('says "try again" when Apple or Google cannot be reached', async () => {
    const broken: IntegrityVerifier = {
      register: attest.register,
      check: async () => Promise.reject(new Error('timeout')),
    };
    const w = await start({ env: { INTEGRITY_MODE: 'enforce' }, adapters: { integrity: broken } });
    const phone = await w.parent();
    expect(await leave(phone, wrap({ kind: 'dev', mac: 'x' }))).toMatchObject({ status: 503, error: 'busy' });
  });
});
