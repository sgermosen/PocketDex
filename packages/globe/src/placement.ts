/** Placing the globe: the secret salt, the flavour number and the QR text for the other phones of the family. */
import type { LatLng } from '@game/core';
import { BALANCE, hash32, M_PER_DEG } from '@game/core';
import { fromBase64Url, toBase64Url } from './bytes.ts';
import type { PlacedGlobe } from './types.ts';

const SALT_BYTES = 16;
/** Degrees are shared with 7 decimals: about one centimetre. */
const FINE = 1e7;
const FLAVOURS = 64;
/** Web mercator, and therefore the atlas, ends here. */
const MAX_LAT = 85;

/** -180 up to, but not including, 180, in whole 10-millionths so that nothing is lost by calculating. */
const wrapLng = (lng: number): number => {
  const turn = 360 * FINE;
  return (((((Math.round(lng * FINE) + turn / 2) % turn) + turn) % turn) - turn / 2) / FINE;
};

export function newSalt(random: (n: number) => Uint8Array): string {
  const bytes = random(SALT_BYTES);
  if (bytes.length !== SALT_BYTES) throw new Error('The random source must return 16 bytes');
  return toBase64Url(bytes);
}

export function saltBytes(salt: string): Uint8Array {
  const bytes = fromBase64Url(salt);
  if (bytes?.length !== SALT_BYTES) throw new Error('The salt must be base64url of 16 bytes');
  return bytes;
}

/**
 * The numbers that every phone of the family uses. The share code keeps 7 decimals, so the phone that placed the
 * globe has to round as well; otherwise the two maps could differ.
 */
export function settle(globe: PlacedGlobe): PlacedGlobe {
  const { lat, lng } = globe.center;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > MAX_LAT)
    throw new Error('A globe needs a place on Earth');
  const { minGlobeM, maxGlobeM } = BALANCE.reach;
  return {
    center: { lat: Math.round(lat * FINE) / FINE, lng: wrapLng(lng) },
    radiusM: Math.round(Math.min(maxGlobeM, Math.max(minGlobeM, globe.radiusM))),
    salt: globe.salt,
  };
}

/**
 * 0-63: which species are more common in this 5 km cell. About 300,000 cells of the Earth share every number, so it
 * says nothing about the place. It is the only number made from the centre that leaves the phone with a command.
 * All that leaves: ADR 003.
 */
export function flavourOf(center: LatLng): number {
  const step = BALANCE.spawn.regionCellM / M_PER_DEG;
  const row = Math.floor(center.lat / step);
  const shrink = Math.max(0.05, Math.cos(((row + 0.5) * step * Math.PI) / 180));
  const column = Math.floor(wrapLng(center.lng) / (step / shrink));
  return hash32('flavour', row, column) % FLAVOURS;
}

const PREFIX = 'MB1:';
const CODE_BYTES = 4 + 4 + 2 + SALT_BYTES + 4;
const checksum = (body: Uint8Array): number => hash32(PREFIX, toBase64Url(body));

/** Text for a QR image that another phone of the family scans from this screen. Never send it over a network. */
export function encodeShare(globe: PlacedGlobe): string {
  const { center, radiusM, salt } = settle(globe);
  const bytes = new Uint8Array(CODE_BYTES);
  const view = new DataView(bytes.buffer);
  view.setInt32(0, Math.round(center.lat * FINE));
  view.setInt32(4, Math.round(center.lng * FINE));
  view.setUint16(8, radiusM);
  bytes.set(saltBytes(salt), 10);
  view.setUint32(CODE_BYTES - 4, checksum(bytes.subarray(0, CODE_BYTES - 4)));
  return PREFIX + toBase64Url(bytes);
}

/** null for everything that is not a complete, undamaged code of this version. */
export function decodeShare(text: string): PlacedGlobe | null {
  const code = text.trim();
  if (!code.startsWith(PREFIX)) return null;
  const bytes = fromBase64Url(code.slice(PREFIX.length));
  if (bytes?.length !== CODE_BYTES) return null;
  const view = new DataView(bytes.buffer);
  if (view.getUint32(CODE_BYTES - 4) !== checksum(bytes.subarray(0, CODE_BYTES - 4))) return null;
  const lat = view.getInt32(0) / FINE;
  const lng = view.getInt32(4) / FINE;
  const radiusM = view.getUint16(8);
  const { minGlobeM, maxGlobeM } = BALANCE.reach;
  if (Math.abs(lat) > MAX_LAT || Math.abs(lng) > 180 || radiusM < minGlobeM || radiusM > maxGlobeM) return null;
  return { center: { lat, lng }, radiusM, salt: toBase64Url(bytes.slice(10, 10 + SALT_BYTES)) };
}
