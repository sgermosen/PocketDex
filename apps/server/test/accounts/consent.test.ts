/** A yes counts only for a text that exists in docs/legal, in both languages. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BALANCE } from '@game/core';
import { createTranslator } from '@game/i18n';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { projectRoot } from '../../src/config.ts';
import { REPORT_DAYS } from '../../src/jobs/cleaning.ts';
import { PROOF_YEARS } from '../../src/services/consent-proofs.ts';
import { CONSENT_VERSIONS } from '../../src/services/consent-versions.ts';
import { UNCONFIRMED_DAYS } from '../../src/services/farewell.ts';
import type { World } from '../support/world.ts';
import { child, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

describe.each(['en', 'es'])('the consent texts in %s', (language) => {
  const text = (file: string): string => readFileSync(join(projectRoot(), 'docs/legal', language, file), 'utf8');
  const version = (file: string): string | undefined => /^version: (.+)$/m.exec(text(file))?.[1];

  it('begin with the one that the app shows today', () => {
    expect(version('parental-consent.md')).toBe(CONSENT_VERSIONS[0]);
  });

  it('are all there, also the older ones that still count', () => {
    for (const older of CONSENT_VERSIONS.slice(1)) expect(version(`parental-consent-${older}.md`)).toBe(older);
  });

  it('name the day on which the server forgets an address, like the privacy notice and the app', () => {
    const day = new RegExp(`(after|a los|después de) ${UNCONFIRMED_DAYS} (days|días)`);
    for (const file of ['parental-consent.md', 'privacy-notice.md']) expect(text(file), file).toMatch(day);
    expect(createTranslator(language)('account.letter.forgets')).toMatch(day);
  });

  it('name the years of the proof, and the day after which only the day is known', () => {
    const years = new RegExp(
      `(for|durante) ${PROOF_YEARS} (years|años), (only this|only this stays|solo esto|solo queda esto):`,
    );
    for (const file of ['privacy-notice.md', 'delete-your-account.md']) expect(text(file), file).toMatch(years);
    const days = new RegExp(
      `(After|A los) ${BALANCE.limits.exactTimesDays} (days we keep only the day|días guardamos solo el día)`,
    );
    expect(text('privacy-notice.md')).toMatch(days);
  });

  it('name how many families have to be out, so that what they did may stay in the sums', () => {
    const few = `(fewer than|menos de) ${BALANCE.limits.smallGroup} (families|familias)`;
    expect(text('privacy-notice.md')).toMatch(new RegExp(`${few}[^|]+: (after|a los) ${REPORT_DAYS} (days|días)`));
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
