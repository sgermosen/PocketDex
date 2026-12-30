import type { LatLng } from '@game/core';
import { DAY, HOUR, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import { isNight, sunsetAt } from '../src/index.ts';

/**
 * Upper edge of the sun at -0.833 degrees, calculated with the numerical ephemeris DE421 of the Jet Propulsion Laboratory
 * (https://ssd.jpl.nasa.gov/planets/eph_export.html) and Skyfield 1.55 (https://rhodesmill.org/skyfield/almanac.html), rounded to the
 * minute in UTC. The almanacs of the countries are printed from ephemerides of this family; to compare by hand:
 * Spain https://astronomia.ign.es, Argentina https://www.hidro.gob.ar/observatorio/sol.asp, everywhere https://aa.usno.navy.mil/data/RS_OneYear
 */
const TOWNS: Array<{ town: string; place: LatLng; tz: [winter: number, summer: number]; sunsets: string[] }> = [
  {
    town: 'Madrid',
    place: { lat: 40.4168, lng: -3.7038 },
    tz: [60, 120],
    sunsets: ['2027-01-18T17:16', '2027-03-28T18:35', '2027-06-21T19:48', '2027-09-23T18:11', '2027-12-21T16:51'],
  },
  {
    town: 'Dublin',
    place: { lat: 53.3498, lng: -6.2603 },
    tz: [0, 60],
    sunsets: ['2027-01-18T16:42', '2027-03-28T18:52', '2027-06-21T20:57', '2027-09-23T18:22', '2027-12-21T16:08'],
  },
  {
    town: 'Buenos Aires',
    place: { lat: -34.6037, lng: -58.3816 },
    tz: [-180, -180],
    sunsets: ['2027-01-18T23:08', '2027-03-28T21:54', '2027-06-21T20:50', '2027-09-23T21:51', '2027-12-21T23:06'],
  },
  {
    town: 'Quito',
    place: { lat: -0.1807, lng: -78.4678 },
    tz: [-300, -300],
    sunsets: ['2027-01-18T23:28', '2027-03-28T23:22', '2027-06-21T23:19', '2027-09-23T23:09', '2027-12-21T23:16'],
  },
  {
    town: 'Tromsø',
    place: { lat: 69.6492, lng: 18.9553 },
    tz: [60, 120],
    sunsets: ['2027-03-28T17:33', '2027-09-23T16:44', '2027-11-01T13:45'],
  },
  {
    // from the official table of the Royal Observatory of Belgium: 21:23, 19:44 and 16:37 on the clocks there
    // https://robinfo.oma.be/en/astro-info/sun/sunrise-and-sunset-in-2027/
    town: 'Uccle',
    place: { lat: 50.798, lng: 4.359 },
    tz: [60, 120],
    sunsets: ['2027-05-14T19:23', '2027-09-21T17:44', '2027-12-16T15:37'],
  },
  {
    // almost at the end of the promise of two minutes, and the sun goes down after midnight in June
    town: 'Reykjavík',
    place: { lat: 64.1466, lng: -21.9426 },
    tz: [0, 0],
    sunsets: ['2027-01-18T16:29', '2027-03-28T20:06', '2027-06-22T00:04', '2027-09-23T19:26', '2027-12-21T15:29'],
  },
];
const [MADRID, , , , TROMSO] = TOWNS.map(({ place }) => place) as [LatLng, LatLng, LatLng, LatLng, LatLng];
/** Three in the afternoon of the local day. */
const afternoon = (day: string, tz: number) => ({ now: Date.parse(`${day}T15:00Z`) - tz * MINUTE, tz });
const isSummer = (day: string): boolean => day >= '2027-03-28' && day < '2027-10-31';

describe('sunset', () => {
  it.each(TOWNS)('in $town is exact to two minutes, in every season', ({ place, tz, sunsets }) => {
    for (const expected of sunsets) {
      const day = expected.replace('2027-06-22T00', '2027-06-21T00').slice(0, 10);
      const clock = afternoon(day, isSummer(day) ? tz[1] : tz[0]);
      const found = sunsetAt(place, clock);
      expect(Math.abs(found! - Date.parse(`${expected}Z`)) / MINUTE, expected).toBeLessThanOrEqual(2);
    }
  });

  it('belongs to the whole day of the clock, from midnight to midnight', () => {
    const midnight = Date.parse('2027-01-17T23:00Z');
    const day = sunsetAt(MADRID, { now: midnight, tz: 60 })!;
    for (let hour = 1; hour < 24; hour++) expect(sunsetAt(MADRID, { now: midnight + hour * HOUR, tz: 60 })).toBe(day);
    expect(sunsetAt(MADRID, { now: midnight - 1, tz: 60 })).toBeLessThan(day - 23 * HOUR);
    expect(sunsetAt(MADRID, { now: midnight + DAY, tz: 60 })).toBeGreaterThan(day + 23 * HOUR);
  });

  it('is the same moment before and after the clocks have changed to summer time', () => {
    // at two in the morning of the 28 March it is three at once
    const before = sunsetAt(MADRID, { now: Date.parse('2027-03-28T00:59Z'), tz: 60 });
    const after = sunsetAt(MADRID, { now: Date.parse('2027-03-28T01:00Z'), tz: 120 });
    expect(after).toBe(before);
    expect(Math.abs(after! - Date.parse('2027-03-28T18:35Z')) / MINUTE).toBeLessThanOrEqual(2);
  });

  it('happens where the globe is, also when the phone is still set to another country', () => {
    const now = Date.parse('2027-01-18T14:00Z');
    const home = sunsetAt(MADRID, { now, tz: 60 });
    // on holiday from Ireland, Argentina, New York and India
    for (const tz of [0, -180, -300, 330]) expect(sunsetAt(MADRID, { now, tz })).toBe(home);
  });

  it('is found on both sides of the date line', () => {
    // Apia is thirteen hours ahead of UTC and lies as far west as Alaska
    for (const place of [
      { lat: -13.83, lng: -171.77 },
      { lat: -13.83, lng: 188.23 },
    ]) {
      const clock = afternoon('2027-01-18', 780);
      const hours = (sunsetAt(place, clock)! - clock.now) / HOUR;
      // the evening of the same day, about seven o'clock
      expect(hours).toBeGreaterThan(3.5);
      expect(hours).toBeLessThan(5);
    }
  });

  it('does not exist when the sun stays up or down all day', () => {
    expect(sunsetAt(TROMSO, afternoon('2027-06-21', 120))).toBeNull();
    expect(sunsetAt(TROMSO, afternoon('2027-12-21', 60))).toBeNull();
    expect(sunsetAt({ lat: 90, lng: 0 }, afternoon('2027-06-21', 0))).toBeNull();
  });
});

describe('night', () => {
  it('is when the sun stands six degrees below the horizon, as the ephemeris DE421 sees it', () => {
    const at = (place: LatLng, time: string) => isNight(place, Date.parse(`${time}Z`));
    const dublin = { lat: 53.35, lng: -6.26 };
    // the sun goes down at 16:08 in Dublin, and the street lamps are needed about forty minutes later
    expect(at(dublin, '2027-12-21T16:10')).toBe(false);
    expect(at(dublin, '2027-12-21T17:00')).toBe(true);
    expect(at(dublin, '2027-12-21T07:30')).toBe(true);
    expect(at(dublin, '2027-12-21T08:20')).toBe(false);
    // the middle of the day in a winter without sun, and midnight in a summer without night
    expect(at(TROMSO, '2027-12-21T11:00')).toBe(false);
    expect(at(TROMSO, '2027-12-21T16:00')).toBe(true);
    expect(at(TROMSO, '2027-06-21T23:00')).toBe(false);
    // on the date line it is the same moment on both sides
    for (const now of [0, 6, 12, 18].map((hour) => Date.parse('2027-03-28T00:00Z') + hour * HOUR))
      expect(isNight({ lat: -17, lng: 180 }, now)).toBe(isNight({ lat: -17, lng: -180 }, now));
  });
});
