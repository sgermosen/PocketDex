/**
 * Which app is asking? A family keeps an old one for a year, while the server gets new creatures, rules and commands every few
 * weeks. Every request names platform and version (`HEADERS.client`: "ios/1.2.0"), and phone and server compare them alike.
 */
import type { DevicePlatform } from './api.ts';

export const PLATFORMS: readonly DevicePlatform[] = ['ios', 'android', 'web'];

export interface AppClient {
  platform: DevicePlatform;
  version: string;
}

/** The stores take three numbers. A build that was never meant for them calls itself 0.0.0. */
function numbersOf(version: string): number[] | null {
  const found = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.exec(version);
  const numbers = found?.slice(1).map(Number) ?? [];
  return numbers.some((n) => n > 0) ? numbers : null;
}

export const isVersion = (text: string): boolean => numbersOf(text) !== null;

/** Below 0 when `a` is the older one. Whatever is no version counts as the newest: a build for tests is never too old. */
export function compareVersions(a: string, b: string): number {
  const x = numbersOf(a);
  const y = numbersOf(b);
  if (!x || !y) return Number(!x) - Number(!y);
  const at = x.findIndex((n, i) => n !== y[i]);
  return at < 0 ? 0 : x[at]! - y[at]!;
}

/** False as well when nobody can read the limit: a wrong word in the console must not lock out every phone. */
export const isOlder = (version: string, limit: string): boolean =>
  isVersion(limit) && compareVersions(version, limit) < 0;

/** null for everybody who is not one of our apps, such as the console. */
export function clientOf(header: string | undefined): AppClient | null {
  const [platform, version, ...more] = (header ?? '').split('/');
  const known = PLATFORMS.find((one) => one === platform);
  return known && version && !more.length ? { platform: known, version } : null;
}
