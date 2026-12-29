/** A yes counts only for a text that exists in docs/legal, in both languages. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { projectRoot } from '../../src/config.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import type { World } from '../support/world.ts';
import { child, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

describe.each(['en', 'es'])('the consent texts in %s', (language) => {
  const version = (file: string): string | undefined =>
    /^version: (.+)$/m.exec(readFileSync(join(projectRoot(), 'docs/legal', language, file), 'utf8'))?.[1];

  it('begin with the one that the app shows today', () => {
    expect(version('parental-consent.md')).toBe(CONSENT_VERSIONS[0]);
  });

  it('are all there, also the older ones that still count', () => {
    for (const older of CONSENT_VERSIONS.slice(1)) expect(version(`parental-consent-${older}.md`)).toBe(older);
  });
});

describe('adding a child', () => {
  it('writes down which text the parent has read, who said yes and when', async () => {
    const parent = await world.parent();
    const { playerId } = await parent.ok('POST /v1/family/kids', {
      body: { ...child(), consentVersion: CONSENT_VERSIONS[0] },
    });
    expect(await world.db.query('SELECT version, given_by, at FROM consents WHERE player_id = $1', [playerId])).toEqual(
      [{ version: CONSENT_VERSIONS[0], given_by: parent.id, at: world.clock.now() }],
    );
  });

  it.each([
    ['an older text that nobody shows any more', { consentVersion: '2026-11-30' }],
    ['a text of tomorrow', { consentVersion: '2099-01-01' }],
    ['an invented one', { consentVersion: 'demo' }],
    ['nearly the right one', { consentVersion: `${CONSENT_VERSIONS[0]} ` }],
    ['all of them at once', { consentVersion: [...CONSENT_VERSIONS] }],
    ['no text', { consentVersion: undefined }],
    ['nothing', { consentVersion: '' }],
  ])('is refused with %s, and nothing of the child is stored', async (_, change) => {
    const parent = await world.parent();
    expect(await parent.send('POST', '/v1/family/kids', { ...child(), ...change })).toMatchObject({
      status: 400,
      error: 'invalid',
    });
    expect((await parent.ok('GET /v1/me')).family.members).toHaveLength(1);
  });
});
