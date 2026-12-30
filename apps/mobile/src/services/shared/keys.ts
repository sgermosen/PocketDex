/** Names under which things are kept on the phone. */

/** Region packs of the map: they tell roughly where a family lives. Kept out of the database and out of every backup. */
const REGION = 'region/';
export const regionKey = (x: number, y: number): string => `${REGION}${x}/${y}`;
export const regionListKey = `${REGION}list`;
/** Per square: name of the answer that is here, and when the server was last asked. */
export const regionNewsKey = `${REGION}news`;
export const isPlaceKey = (key: string): boolean => key.startsWith(REGION);

/** In the database since the first start of this installation. */
export const INSTALLED = 'installed';

/** The parcel that somebody has begun to open. The name of a friend stands on it, so it goes with the family when somebody signs out. */
export const HELD_PARCEL = 'gifts.held';

/**
 * Everything in the Keychain or Keystore. The Keychain of an iPhone survives when the app is deleted, so a fresh
 * installation empties these first: the phone may have a new owner.
 */
export const SECURE = {
  session: 'session',
  globe: 'globe',
  /** "Not here": places that the grown-up of this phone has taken out. Not with the maps, because a phone that is full empties that folder. */
  quiet: 'globe.quiet',
  deviceId: 'device.id',
  trust: 'device.trust',
  proofKey: 'attest.key',
} as const;
