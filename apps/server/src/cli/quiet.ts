/** "Here nobody waits": takes a dangerous place out of the game on all phones. What to do around it: infra/README.md. */
import { z } from 'zod';
import { squareOf } from '../atlas/tile.ts';
import type { ServerClock } from '../lib/clock.ts';
import { addDays, systemClock, utcDay } from '../lib/clock.ts';
import type { NewQuietPlace, QuietPlace, QuietReason } from '../services/quiet.ts';
import { QUIET_RADIUS_M, QUIET_REASONS, Quiet } from '../services/quiet.ts';
import type { CliCommand } from './command.ts';
import { UsageError, withDb } from './command.ts';

const YEAR_DAYS = 365;
/** Whoever looks at the list has this long to look at the place again. */
const ENDS_SOON_DAYS = 30;
const { min, max } = QUIET_RADIUS_M;

/** The list of all commands has no room for so much. Whoever types something wrong sees it. */
const HOW = `quiet add LATITUDE LONGITUDE METRES WHY [UNTIL]
      ${min} to ${max} metres. WHY is one of: ${QUIET_REASONS.join(' ')}. Without UNTIL (a day like 2027-05-31) it is one year
quiet list
quiet remove ID`;
const wrong = (what: string): UsageError => new UsageError(`${what}\n\n${HOW}\n`);

function number(text: string | undefined, what: string, least: number, most: number): number {
  // no comma, no degrees and minutes: a place that was misunderstood would stay dangerous
  const value = /^-?\d+(\.\d+)?$/.test(text ?? '') ? Number(text) : Number.NaN;
  if (!(value >= least && value <= most))
    throw wrong(`${what} is a number from ${least} to ${most}, for example ${what === 'METRES' ? '80' : '48.13743'}`);
  return value;
}

export function readPlace(args: readonly string[], now: number): NewQuietPlace {
  const [lat, lng, metres, why, until = addDays(utcDay(now), YEAR_DAYS), ...rest] = args;
  if (rest.length) throw wrong('That was too much. The reason is one word');
  const place = {
    lat: number(lat, 'LATITUDE', -85, 85),
    lng: number(lng, 'LONGITUDE', -180, 180),
    radiusM: number(metres, 'METRES', min, max),
  };
  if (!Number.isInteger(place.radiusM)) throw wrong('METRES is a whole number');
  if (!QUIET_REASONS.includes(why as QuietReason)) throw wrong(`WHY is one of: ${QUIET_REASONS.join(' ')}`);
  if (!z.iso.date().safeParse(until).success) throw wrong('UNTIL is a day like 2027-05-31');
  if (until < utcDay(now)) throw wrong(`UNTIL has passed: today is ${utcDay(now)}`);
  return { ...place, why: why as QuietReason, until };
}

const pinOf = ({ lat, lng }: QuietPlace): string =>
  `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=18/${lat}/${lng}`;

function line(place: QuietPlace, today: string): string {
  const { id, lat, lng, radiusM, why, until } = place;
  const soon = until <= addDays(today, ENDS_SOON_DAYS) ? '   ends soon: look at the place again' : '';
  return `${id}   ${lat} ${lng}   ${radiusM} m   ${why}   until ${until}${soon}`;
}

/** Returns the exit code. */
export async function runQuiet(
  [what, ...args]: readonly string[],
  {
    quiet,
    clock,
    say,
    complain,
  }: { quiet: Quiet; clock: ServerClock; say(text: string): void; complain(text: string): void },
): Promise<number> {
  const today = utcDay(clock.now());
  if (what === 'add') {
    const place = await quiet.add(readPlace(args, clock.now()));
    say(`${line(place, today)}
Square ${squareOf(place)}. Look whether the pin is right: ${pinOf(place)}
On all phones within a day. Taken back with: quiet remove ${place.id}`);
    return 0;
  }
  if (what === 'list' && !args.length) {
    const places = await quiet.list();
    say(places.length ? places.map((place) => line(place, today)).join('\n') : 'There are no quiet places');
    return 0;
  }
  if (what === 'remove' && args.length === 1) {
    if (!z.uuid().safeParse(args[0]).success) throw wrong('ID is the first word of a line of "quiet list"');
    if (await quiet.remove(args[0]!)) {
      say('Taken back. On all phones within a day');
      return 0;
    }
    complain('There is no such place');
    return 1;
  }
  throw wrong('It begins with add, list or remove');
}

export const quietPlaces: CliCommand = {
  name: 'quiet',
  takes: 'add|list|remove ...',
  about: 'Takes a dangerous place out of the game, on all phones within a day.',
  async run(args, { config, say, complain }) {
    return withDb(config(), (db) => {
      const clock = systemClock;
      return runQuiet(args, { quiet: new Quiet({ db, clock }), clock, say, complain });
    });
  },
};
