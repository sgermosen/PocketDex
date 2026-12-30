/** Versions of the app: which one is older, and who is asking. */
import { describe, expect, it } from 'vitest';
import { clientOf, compareVersions, isOlder, isVersion } from '../src/index.ts';

/** What a build for tests calls itself, and everything that nobody can read. */
const NO_VERSION = [
  '0.0.0',
  '',
  '1',
  '1.2',
  '1.2.3.4',
  'v1.2.3',
  '1.2.3-beta',
  '1.02.3',
  '-1.2.3',
  '1.2.x',
  ' 1.2.3',
  '1.2.1234567',
];

describe('two versions', () => {
  it('are compared number by number, not letter by letter', () => {
    const inOrder = ['0.0.1', '0.1.0', '0.9.9', '1.0.0', '1.0.1', '1.9.2', '1.10.0', '1.10.10', '2.0.0', '10.0.0'];
    for (const [i, a] of inOrder.entries())
      for (const [j, b] of inOrder.entries())
        expect(Math.sign(compareVersions(a, b)), `${a} ${b}`).toBe(Math.sign(i - j));
    expect(compareVersions('1.10.0', '1.9.2')).toBeGreaterThan(0);
    expect([...inOrder].reverse().sort(compareVersions)).toEqual(inOrder);
  });

  it.each(NO_VERSION)('"%s" is no version and counts as the newest', (text) => {
    expect(isVersion(text)).toBe(false);
    expect(compareVersions(text, '999.0.0')).toBeGreaterThan(0);
    expect(compareVersions('999.0.0', text)).toBeLessThan(0);
    expect(compareVersions(text, '0.0.0')).toBe(0);
  });
});

describe('too old', () => {
  it('is only what stands before the limit', () => {
    expect(isOlder('1.9.2', '1.10.0')).toBe(true);
    expect(isOlder('1.10.0', '1.10.0')).toBe(false);
    expect(isOlder('1.10.1', '1.10.0')).toBe(false);
  });

  it('is never a build for tests', () => {
    for (const text of NO_VERSION) expect(isOlder(text, '999.0.0'), text).toBe(false);
  });

  it('is nobody when the limit cannot be read', () => {
    for (const text of NO_VERSION) expect(isOlder('1.0.0', text), text).toBe(false);
  });
});

describe('who is asking', () => {
  it('names platform and version of our apps', () => {
    expect(clientOf('ios/1.2.0')).toEqual({ platform: 'ios', version: '1.2.0' });
    expect(clientOf('android/1.10.3')).toEqual({ platform: 'android', version: '1.10.3' });
    expect(clientOf('web/0.0.0')).toEqual({ platform: 'web', version: '0.0.0' });
  });

  it.each([undefined, '', 'console/1', 'ios', 'ios/', '/1.2.0', 'iOS/1.2.0', 'ios/1.2.0/7', 'constructor/1.2.0'])(
    'is nobody that we know: %s',
    (header) => {
      expect(clientOf(header)).toBeNull();
    },
  );
});
