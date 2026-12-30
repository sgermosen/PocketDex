/**
 * The privacy guard: refuses every request that carries something like a position, at any depth. The app never
 * sends one; this makes sure that no future version, plugin or mistake does. It sees every text on its way in, so it
 * also refuses what no database can keep.
 */
import { refuse } from './errors.ts';

/** Words of a property name that can only mean a place. */
const WORDS = new Set([
  'lat',
  'lats',
  'lng',
  'lngs',
  'lon',
  'lons',
  'latitude',
  'longitude',
  'latlng',
  'latlon',
  'lnglat',
  'lonlat',
  'coord',
  'coords',
  'coordinate',
  'coordinates',
  'position',
  'positions',
  'location',
  'locations',
  'geolocation',
  'geo',
  'geohash',
  'geopoint',
  'geojson',
  'altitude',
  'address',
  'addresses',
  'street',
  'postcode',
  'postalcode',
  'zipcode',
  'city',
  'plz',
  'ssid',
  'bssid',
]);
/** The same inside a name that is written without separators, like "homelatitude". */
const INSIDE = /latitude|longitude|latlng|latlon|lnglat|lonlat|geohash|geopoint|geolocation|coordinate/;
/** "52.5200, 13.4050" or a geo: link inside a text. */
const PAIR = /-?\d{1,3}\.\d{3,20}\s{0,3}[,;/\s]\s{0,3}-?\d{1,3}\.\d{3,20}|\bgeo:-?\d/i;

/** NUL, or one half of a sign that has two. */
const BROKEN = /[\0\p{Surrogate}]/u;

const MAX_DEPTH = 40;

/** Names that only look like a place. path: where the name was found, such as "state.creatures". */
export type KnownWord = (key: string, path: string) => boolean;

function isPlaceName(key: string): boolean {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/);
  return words.some((w) => WORDS.has(w)) || INSIDE.test(words.join(''));
}

const brokenText = () => refuse('invalid', 'The request has a text with characters that cannot be kept');

/** [52.52001, 13.40495]: two numbers with street-level precision in the range of a latitude and a longitude. */
const isPointLike = (list: unknown[]): boolean =>
  list.length === 2 &&
  list.every((n) => typeof n === 'number' && Math.abs(n) <= 180 && Math.abs(n * 1000 - Math.round(n * 1000)) > 1e-6) &&
  list.some((n) => Math.abs(n as number) > 1);

/**
 * Path of the first thing that looks like a place, or null. `known` are ids of our own content: a creature may be
 * called "street-musician".
 */
export function findPlace(value: unknown, known: KnownWord = () => false, path = '', depth = 0): string | null {
  if (depth > MAX_DEPTH) throw refuse('invalid', 'The request is nested too deeply');
  if (typeof value === 'string') {
    if (BROKEN.test(value)) throw brokenText();
    return PAIR.test(value) ? path || 'text' : null;
  }
  if (value === null || typeof value !== 'object') return null;
  if (Array.isArray(value)) {
    if (isPointLike(value)) return path || 'list';
    for (let i = 0; i < value.length; i++) {
      const found = findPlace(value[i], known, `${path}[${i}]`, depth + 1);
      if (found) return found;
    }
    return null;
  }
  for (const [key, inner] of Object.entries(value)) {
    if (BROKEN.test(key)) throw brokenText();
    const here = path ? `${path}.${key}` : key;
    if (isPlaceName(key) && !known(key, path)) return here;
    const found = findPlace(inner, known, here, depth + 1);
    if (found) return found;
  }
  return null;
}

export function refusePlaces(value: unknown, known?: KnownWord): void {
  const found = findPlace(value, known);
  if (found) throw refuse('privacy', `"${found.slice(0, 80)}" looks like a place. Places never leave the phone`);
}
