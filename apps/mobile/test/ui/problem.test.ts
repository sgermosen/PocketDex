import type { GameErrorCode, Result } from '@game/core';
import { API_ERROR_CODES } from '@game/core';
import { createTranslator, LANGUAGES } from '@game/i18n';
import { describe, expect, it } from 'vitest';
import brand from '../../../../brand.json';
import { NetError } from '../../src/contracts/services.ts';
import { problemText } from '../../src/ui/text/problem.ts';

/** Codes that never come from the server: the phone finds them out by itself. */
const OF_THE_PHONE = ['offline', 'timeout', 'badReply', 'clockWrong', 'http500', 'http502', 'guest', 'expired'];
/** What only developers understand: codes in one word, keys, places for a value that nobody has filled in. */
const FOR_DEVELOPERS = /[a-z][A-Z]|\d{3}|problems\.|common\.|[{}]|developers/;

const t = createTranslator('en');
const from = (code: string, status = 400, retryAfter?: number): string =>
  problemText(t, new NetError(code, 'For developers', status, retryAfter));
const refused = (error: GameErrorCode): Result => ({ ok: false, error, message: 'For developers' });
/** A space that keeps a number and its unit together looks like any other one. */
const plain = (text: string): string => text.replaceAll('\u00a0', ' ');

describe.each(LANGUAGES)('in $name', ({ id }) => {
  const here = createTranslator(id);

  it.each([...API_ERROR_CODES, ...OF_THE_PHONE])('there are words for %s', (code) => {
    for (const text of [
      problemText(here, new NetError(code, 'For developers', 503, 90)),
      problemText(here, new NetError(code, 'For developers', 0)),
      problemText(here, code),
    ]) {
      expect(text).not.toBe(here('common.error.unknown'));
      expect(text).not.toMatch(FOR_DEVELOPERS);
    }
  });
});

describe('one text for what means the same', () => {
  it.each([
    ['clock', 'clockWrong'],
    ['expired', 'session'],
    ['alreadyImported', 'importRefused'],
    ['receiptUsed', 'receiptRefused'],
    ['replay', 'signature'],
    ['challenge', 'integrity'],
    ['work', 'integrity'],
  ])('%s and %s', (one, other) => {
    expect(from(one)).toBe(from(other));
  });

  it.each(['http500', 'http502', 'internal', 'badReply', 'tooLarge', 'privacy'])('%s: we have stumbled', (code) => {
    expect(from(code, 500)).toBe(t('common.network.problem'));
  });
});

describe('how long to wait', () => {
  it.each([
    [undefined, 'Wait a moment and try again.'],
    [2, 'Wait a moment and try again.'],
    [59, 'Wait a moment and try again.'],
    [60, 'Wait 1 min and try again.'],
    [90, 'Wait 2 min and try again.'],
    [3_600, 'Wait 1 h and try again.'],
    [6 * 24 * 3_600 + 60, 'Wait 7 days and try again.'],
  ])('%s seconds', (seconds, end) => {
    expect(plain(from('slowDown', 429, seconds))).toMatch(new RegExp(`${end}$`));
    expect(plain(from('busy', 503, seconds))).toMatch(new RegExp(`${end}$`));
  });

  it('never promises to send it later', () => {
    for (const code of ['offline', 'timeout']) expect(from(code, 0)).not.toMatch(/keep|later|soon/i);
  });
});

describe('codes that the rules and the server share', () => {
  it('busy: the server has too much to do, the rules want one thing at a time', () => {
    expect(from('busy', 503)).toBe(t('problems.busy', { time: 'a moment' }));
    expect(from('busy', 409)).toBe(t('common.error.busy'));
    expect(problemText(t, refused('busy'))).toBe(t('common.error.busy'));
    expect(problemText(t, 'busy')).toBe(t('common.error.busy'));
  });

  it('notFound: something is gone, or a Brumigo has moved on', () => {
    expect(from('notFound', 404)).toBe(t('problems.notFound'));
    expect(problemText(t, refused('notFound'))).toBe(t('common.error.notFound'));
  });

  it('all other refusals of the rules are the same from both sides', () => {
    for (const code of ['dailyCap', 'notEnoughItems', 'parentOnly', 'lifetimeCap'] as const) {
      expect(from(code, 409)).toBe(t(`common.error.${code}`));
      expect(problemText(t, refused(code))).toBe(t(`common.error.${code}`));
    }
  });
});

it('says where to write, never that no money has moved', () => {
  for (const code of ['suspended', 'receiptRefused', 'receiptUsed']) expect(from(code)).toContain(brand.supportEmail);
  for (const code of ['receiptRefused', 'receiptUsed']) expect(from(code)).toContain('If it took money');
  for (const code of ['receiptRefused', 'receiptUsed', 'receiptPending'])
    expect(from(code)).not.toMatch(/no money|was not|not (?:been )?(?:taken|charged)/i);
});

it.each([
  undefined,
  null,
  7,
  {},
  [],
  new TypeError('x is not a function'),
  { ok: true },
  { code: 'offline' },
  'http418',
])('has a kind word for %s as well', (error) => {
  expect(problemText(t, error)).toBe(t('common.error.unknown'));
});
