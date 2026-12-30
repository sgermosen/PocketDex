/**
 * Does anything leave the phone that says where a family is? This reads its letters as somebody would who sits in the middle and wants to
 * know it: every address, every header and body, every word on the live line, and what the app writes into the log of the phone.
 *
 *   const letters = readLetters(game);                       // before game.open()
 *   ...
 *   expect(placesIn(await letters(), here)).toEqual([]);
 *
 * It does not ask our own privacy gates (`privacy-gate.ts` of the app, `privacy.ts` of the server): they are what it looks after.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import type { PlacedGlobe } from '@game/globe';
import { encodeShare, packsFor } from '@game/globe';
import type { Game } from './game.ts';

export interface Letter {
  /** 'POST http://localhost:20001/v1/player/sync', 'LINE ws://localhost:20001/v1/ws', or 'LOG'. */
  to: string;
  headers: Record<string, string>;
  body: string;
}

/** What nobody else may know. Collected on the way, because only this phone has it. */
export interface Here {
  globe: PlacedGlobe;
  /** Directions, and metres inside of the globe. */
  numbers: readonly number[];
  /** Names of streets. */
  words: readonly string[];
}

/** A request that was cut off, because somebody has closed the app, never says what the browser has added to it. */
const OVERDUE_MS = 2_000;

/** Everything that leaves this page from now on. What lies inside of the page itself (blob:, data:) goes nowhere. */
export function readLetters({ page }: Game): () => Promise<Letter[]> {
  const letters: Array<{ seen: Letter; whole: Promise<Letter> }> = [];
  const add = (seen: Letter, whole = Promise.resolve(seen)) => letters.push({ seen, whole });
  page.on('request', (request) => {
    if (/^(blob|data):/.test(request.url())) return;
    const seen = {
      to: `${request.method()} ${request.url()}`,
      headers: request.headers(),
      body: request.postData() ?? '',
    };
    const whole = request.allHeaders().then(
      (headers) => ({ ...seen, headers }),
      () => seen,
    );
    add(seen, whole);
  });
  page.on('websocket', (line) => {
    const to = `LINE ${line.url()}`;
    add({ to, headers: {}, body: '' });
    line.on('framesent', ({ payload }) => add({ to, headers: {}, body: payload.toString() }));
  });
  page.on('console', (message) => add({ to: 'LOG', headers: {}, body: message.text() }));
  return () => Promise.all(letters.map(({ seen, whole }) => Promise.race([whole, sleep(OVERDUE_MS, seen)])));
}

/** One of these words in a name is enough: 'homeLat', 'last_position'. */
const NAMES = new Set([
  ...['lat', 'lats', 'latitude', 'lng', 'lngs', 'lon', 'lons', 'longitude', 'pos', 'position', 'positions'],
  ...['center', 'centre', 'salt', 'heading', 'bearing', 'coord', 'coords', 'coordinates', 'location', 'street'],
]);
/** Names that are too short to be looked for inside of others. */
const AXES = new Set(['x', 'y']);
const isPlaceName = (name: string): boolean =>
  AXES.has(name.toLowerCase()) ||
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((word) => NAMES.has(word));

/** A text and everything that is packed into it: %2D20.5, and the JSON that a header carries as base64. */
function unpacked(text: string, depth = 0): string[] {
  if (depth > 3) return [];
  const inside: string[] = [];
  if (/%[0-9a-f]{2}/i.test(text)) {
    try {
      inside.push(decodeURIComponent(text));
    } catch {
      // a percent sign that is only a percent sign
    }
  }
  for (const [packed] of text.matchAll(/[\w+/-]{16,}/g)) {
    const plain = Buffer.from(packed, 'base64').toString('utf8');
    if (/^[\x20-\x7e\s]+$/.test(plain)) inside.push(plain);
  }
  return [text, ...inside.flatMap((one) => unpacked(one, depth + 1))];
}

/** A little more than three decimals say: whoever cuts or rounds a place to them has still told which street it is. */
const CLOSE = 0.02;
/** Whole numbers are easier to meet by chance, so they have to lie inside of the globe. */
const INSIDE = 0.005;
/** Degrees that were written without a point. */
const UNITS = [1e5, 1e6, 1e7];
/** Metres inside of the globe say something only together with all of their decimals. A direction has two. */
const FINE = 5;

function numberIn(text: string, { globe: { center }, numbers }: Here): string | null {
  // a time has decimals as well: "2026-12-30T16:00:44.612Z"
  const plain = text.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z?/g, ' ');
  const degrees = (value: number, near: number): string | null => {
    for (const [axis, place] of Object.entries(center))
      if (Math.abs(Math.abs(value) - Math.abs(place)) < near) return `the ${axis} of the globe`;
    return null;
  };
  for (const [said] of plain.matchAll(/-?\d+\.\d{2,}/g)) {
    const decimals = said.length - said.indexOf('.') - 1;
    const value = Number(said);
    const found = decimals >= 3 ? degrees(value, CLOSE) : null;
    if (found) return `${said} is ${found}`;
    for (const secret of numbers) {
      const fine = Math.min(FINE, (String(secret).split('.')[1] ?? '').length);
      if (fine >= 2 && decimals >= fine && Math.abs(Math.abs(value) - Math.abs(secret)) < 10 ** -fine)
        return `${said} is a way or a direction inside of the globe`;
    }
  }
  // not the digits in the middle of a signature
  for (const [said] of plain.matchAll(/(?<![\w.])-?\d{6,}(?![\w.])/g))
    for (const unit of UNITS) {
      const found = degrees(Number(said) / unit, INSIDE);
      if (found) return `${said} is ${found}`;
    }
  return null;
}

/** The secret of the family in every form that it has, and the squares of the map with their full name. */
const wordsOf = ({ globe, words }: Here): string[] => [
  globe.salt,
  Buffer.from(globe.salt, 'base64url').toString('hex'),
  // the code for another phone begins with both numbers
  encodeShare(globe).split(':')[1]!.slice(0, 10),
  ...packsFor(globe),
  ...words,
];

/** The map is asked for by the number of a whole region (docs/adr/003). The answer: which square, or null for every other letter. */
export const squareOf = ({ to }: Letter): string | null => /\/v1\/atlas\/(12\/\d+\/\d+)$/.exec(to)?.[1] ?? null;

/** Everything in these letters that says where somebody is, in plain words. */
export function placesIn(letters: readonly Letter[], here: Here): string[] {
  const secrets = wordsOf(here);
  const found: string[] = [];
  for (const letter of letters) {
    const square = squareOf(letter);
    const address = letter.to.replace(square ?? '\0', '');
    const parts: Array<[part: string, text: string]> = [
      ['the address', address],
      ...Object.entries(letter.headers).map(([name, value]): [string, string] => [
        `the header ${name}`,
        `${name}: ${value}`,
      ]),
      ['the body', letter.body],
    ];
    if (!letter.body && Number(letter.headers['content-length'] ?? 0) > 0)
      found.push(`the body of ${letter.to.slice(0, 120)}: nobody can read it here`);
    for (const [part, packed] of parts)
      for (const text of unpacked(packed)) {
        // "lat": in a body, lat= in an address, and \"lat\": in a text inside of a text
        const name = [...text.matchAll(/([A-Za-z_][\w-]*)\\*["']?\s*[:=]/g)].find(([, one]) => isPlaceName(one!));
        const word = secrets.find((one) => text.includes(one));
        const what =
          (name && `"${name[1]}" is the name of a place`) ??
          (word && `"${word}" is known to nobody else`) ??
          numberIn(text, here);
        if (what) found.push(`${part} of ${letter.to.slice(0, 120)}: ${what}`);
      }
  }
  return [...new Set(found)];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
/** The names of all fields, one below the other: { from: { kind, slot } } is 'from.kind from.slot'. */
const fieldsOf = (value: Record<string, unknown>, above = ''): string[] =>
  Object.entries(value).flatMap(([name, inner]) =>
    isObject(inner) && !Array.isArray(inner) ? fieldsOf(inner, `${above}${name}.`) : [`${above}${name}`],
  );

/**
 * What the game has told the server about the walk, as the names of everything in it: 'walk meters mode ms ring'. A number that means a place under
 * an innocent name is found by nobody who looks for places. But it has a name, and somebody has to have thought about that name.
 */
export function commandsIn(letters: readonly Letter[]): string[] {
  const all = new Set<string>();
  for (const { to, body } of letters) {
    if (!to.endsWith('/v1/player/sync')) continue;
    const { commands } = JSON.parse(body) as { commands: Array<{ cmd: { type: string; key?: string } }> };
    for (const { cmd } of commands) {
      const { type, key, ...fields } = cmd;
      all.add([type, ...(key ? [key] : fieldsOf(fields).sort())].join(' '));
    }
  }
  return [...all].sort();
}
