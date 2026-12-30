/**
 * When the sun goes down over a globe. Together with the day this moment is a line on the Earth on which a family lives:
 * it stays on the phone, and nothing that reaches the server may happen because of it.
 */
import type { Clock, LatLng } from '@game/core';
import { DAY, MINUTE } from '@game/core';

const RAD = Math.PI / 180;
/** Noon of the first of January 2000 in UTC. The formulas count days from there. */
const EPOCH = Date.UTC(2000, 0, 1, 12);
/** The upper edge of the sun touches the horizon, and the air bends its light. */
const HORIZON = Math.sin(-0.833 * RAD);
/** So far below the horizon a street without lamps is dark: the end of the civil twilight. */
const NIGHT = Math.sin(-6 * RAD);
const DEGREES_PER_MS = 360 / DAY;
/** The sun moves on between noon and evening. After three looks the answer stands still to the second. */
const LOOKS = 3;

/** Where the sun stands at a moment: declination in radians, and how far the sundial is ahead of the clock, in degrees. */
function sunAt(ms: number): { declination: number; ahead: number } {
  const days = (ms - EPOCH) / DAY;
  const mean = 280.46 + 0.9856474 * days;
  const anomaly = (357.528 + 0.9856003 * days) * RAD;
  const longitude = (mean + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 0.0000004 * days) * RAD;
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude)) / RAD;
  return {
    declination: Math.asin(Math.sin(tilt) * Math.sin(longitude)),
    ahead: ((((mean - ascension + 180) % 360) + 360) % 360) - 180,
  };
}

/** Is it dark there, in the evening, before the sun comes up, or in the middle of a winter without any sun? */
export function isNight({ lat, lng }: LatLng, now: number): boolean {
  const { declination, ahead } = sunAt(now);
  const sundial = (((now % DAY) - DAY / 2) * DEGREES_PER_MS + lng + ahead) * RAD;
  const height =
    Math.sin(lat * RAD) * Math.sin(declination) + Math.cos(lat * RAD) * Math.cos(declination) * Math.cos(sundial);
  return height < NIGHT;
}

/** The moment of sunset on the local day of this clock, in milliseconds. null = the sun stays up or stays down all day. */
export function sunsetAt({ lat, lng }: LatLng, { now, tz }: Clock): number | null {
  const local = now + tz * MINUTE;
  const noon = local - (((local % DAY) + DAY) % DAY) + DAY / 2 - tz * MINUTE;
  // the noon of the sun that is closest to the noon of the clock: a phone may still be set to another country
  const [day] = [0, -1, 1]
    .map((days) => Math.floor(noon / DAY) * DAY + (0.5 + days) * DAY - lng / DEGREES_PER_MS)
    .sort((a, b) => Math.abs(a - noon) - Math.abs(b - noon)) as [number];

  let sunset = day;
  for (let look = 0; look < LOOKS; look++) {
    const { declination, ahead } = sunAt(sunset);
    const cosine =
      (HORIZON - Math.sin(lat * RAD) * Math.sin(declination)) / (Math.cos(lat * RAD) * Math.cos(declination));
    if (!(Math.abs(cosine) <= 1)) return null;
    sunset = day + (Math.acos(cosine) / RAD - ahead) / DEGREES_PER_MS;
  }
  return Math.round(sunset);
}
