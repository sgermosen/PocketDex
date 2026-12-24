/**
 * The privacy gate: the last check before anything leaves the phone. Positions stay here, so a message that contains
 * something like a coordinate or an address is a mistake in our own code and is refused, never cleaned up silently.
 * The request types already cannot hold positions; this catches what types cannot see. The server checks again.
 */
import { NetError } from '../../contracts/services.ts';

/** Refused as a word anywhere in a name: 'homeLat', 'last_position'. */
const WORDS = new Set([
  ...['lat', 'lats', 'latitude', 'lng', 'lngs', 'lon', 'lons', 'longitude', 'latlng', 'latlon', 'lnglat', 'lonlat'],
  ...['coord', 'coords', 'coordinate', 'coordinates', 'position', 'positions', 'location', 'locations', 'whereabouts'],
  ...['geo', 'geohash', 'geojson', 'geopoint', 'geolocation', 'waypoint', 'waypoints', 'altitude'],
  ...['address', 'addresses', 'street', 'postcode', 'postalcode', 'zipcode', 'city', 'plz', 'ssid', 'bssid'],
]);
/** Refused as a whole name. Inside longer names they may be innocent: 'long-light' is a festival. */
const NAMES = new Set([
  ...[
    'long',
    'pos',
    'fix',
    'fixes',
    'gps',
    'gpsfix',
    'route',
    'geometry',
    'pluscode',
    'elevation',
    'heading',
    'headingdeg',
  ],
  ...['bearing', 'accuracy', 'accuracym', 'streetname', 'housenumber', 'town', 'village', 'district', 'neighbourhood'],
  ...[
    'neighborhood',
    'placename',
    'country',
    'countrycode',
    'globe',
    'center',
    'centre',
    'salt',
    'tile',
    'tiles',
    'region',
  ],
]);
/** "48.13743, 11.57549", a geo: link and the text of the globe's QR code, inside any text. */
const TEXTS = [/-?\d{1,3}\.\d{3,}\s*[,;/ ]\s*-?\d{1,3}\.\d{3,}/, /\bMB\d+:[\w-]{16,}/, /\bgeo:-?\d/i];

function isPlaceName(key: string): boolean {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
  return words.some((w) => WORDS.has(w)) || NAMES.has(words.join('')) || WORDS.has(words.join(''));
}
/** [48.13743, 11.57549] without any name. Two numbers with this much precision are nothing that the game sends. */
const isPoint = (list: unknown[]): boolean =>
  list.length === 2 &&
  list.every((n) => typeof n === 'number' && Math.abs(n) <= 180 && Math.abs(n * 1000 - Math.round(n * 1000)) > 1e-6) &&
  list.some((n) => Math.abs(n as number) > 1);

/** path: where the name was found, such as "body.state.creatures". */
export type KnownWord = (key: string, path: string) => boolean;

/** Path to the first thing that looks like a place, or null. known = names of our own content, see our-words.ts. */
export function findPlace(value: unknown, known: KnownWord = () => false, path = 'body', depth = 0): string | null {
  if (typeof value === 'string') return TEXTS.some((r) => r.test(value)) ? path : null;
  if (typeof value !== 'object' || value === null) return null;
  // nothing we send is this deep; an endless structure must not pass by exhausting the check
  if (depth > 24) return path;
  if (Array.isArray(value)) {
    if (isPoint(value)) return path;
    for (let i = 0; i < value.length; i++) {
      const found = findPlace(value[i], known, `${path}[${i}]`, depth + 1);
      if (found) return found;
    }
    return null;
  }
  for (const [key, child] of Object.entries(value)) {
    // the name itself is the place, so it must not get into the message
    if (TEXTS.some((r) => r.test(key))) return `${path}.*`;
    // yes and no are never a place: "modes.gps" says that a child may walk with satellites
    if (typeof child === 'boolean') continue;
    if (isPlaceName(key) && !known(key, path)) return `${path}.${key}`;
    const found = findPlace(child, known, `${path}.${key}`, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Throws instead of sending. The message names the field, never its value. */
export function refusePlaces(body: unknown, known?: KnownWord): void {
  const found = findPlace(body, known);
  if (found) throw new NetError('privacy', `Refused to send ${found}: positions never leave the phone`);
}
