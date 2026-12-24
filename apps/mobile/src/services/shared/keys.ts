/** Names under which things are kept on the phone. */

/** Region packs of the map: they tell roughly where a family lives. Kept out of the database and out of every backup. */
const REGION = 'region/';
export const regionKey = (x: number, y: number): string => `${REGION}${x}/${y}`;
export const regionListKey = `${REGION}list`;
export const isPlaceKey = (key: string): boolean => key.startsWith(REGION);

/**
 * Everything in the Keychain or Keystore. The Keychain of an iPhone survives when the app is deleted, so a fresh
 * installation empties these first: the phone may have a new owner.
 */
export const SECURE = {
  session: 'session',
  globe: 'globe',
  deviceId: 'device.id',
  trust: 'device.trust',
  proofKey: 'attest.key',
} as const;
